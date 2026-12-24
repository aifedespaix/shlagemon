/**
 * Sons des coups du combat, synthétisés avec la Web Audio API.
 *
 * Chaque camp garde sa famille de timbre (claque vive pour ton Shlagémon, choc
 * sourd pour l'adversaire, « toc » sec au doigt) mais tourne entre quatre
 * variantes, jamais la même deux fois de suite. Le résultat du coup ajoute sa
 * couleur : critique, coup fort (super efficace), coup mou, raté.
 */
import { noiseBuffer } from '~/utils/synthSfx'

export type HitSide = 'player' | 'enemy'
export type HitSfxKind
  = | 'playerAttack' | 'playerStrong' | 'playerWeak' | 'playerCrit'
    | 'enemyAttack' | 'enemyStrong' | 'enemyWeak' | 'enemyCrit'
    | 'hitClick' | 'hitClickBig' | 'hitMiss'

/** Un corps à hauteur qui chute, doublé d'un impact de bruit filtré. */
interface Recipe {
  readonly freq: readonly [number, number]
  readonly wave: OscillatorType
  readonly noiseFreq: number
  readonly duration: number
  readonly noiseGain: number
  readonly bodyGain: number
  /** Second contact, plus faible, après ce délai (s) : « pa-tac ». */
  readonly echo?: number
}

function recipe(from: number, to: number, wave: OscillatorType, noiseFreq: number, duration: number, noiseGain: number, bodyGain: number, echo?: number): Recipe {
  return {
    freq: [from, to],
    wave,
    noiseFreq,
    duration,
    noiseGain,
    bodyGain,
    echo,
  }
}

export const HIT_VARIANTS = {
  player: [
    recipe(320, 90, 'square', 1800, 0.12, 0.6, 0.25),
    recipe(440, 140, 'square', 2700, 0.09, 0.75, 0.18),
    recipe(250, 75, 'triangle', 1300, 0.13, 0.55, 0.45),
    recipe(360, 110, 'square', 2100, 0.08, 0.6, 0.22, 0.05),
  ],
  enemy: [
    recipe(180, 55, 'sawtooth', 900, 0.16, 0.55, 0.3),
    recipe(140, 45, 'sawtooth', 650, 0.2, 0.6, 0.32),
    recipe(220, 62, 'triangle', 1150, 0.14, 0.55, 0.52),
    recipe(160, 58, 'square', 800, 0.11, 0.55, 0.2, 0.06),
  ],
  click: [
    recipe(900, 260, 'triangle', 3200, 0.07, 0.5, 0.45),
    recipe(1080, 330, 'triangle', 3900, 0.055, 0.55, 0.4),
    recipe(760, 220, 'triangle', 2600, 0.08, 0.5, 0.5),
    recipe(980, 300, 'sine', 3400, 0.065, 0.45, 0.55),
  ],
} satisfies Record<string, Recipe[]>

type Family = keyof typeof HIT_VARIANTS

const lastVariant: Partial<Record<Family, number>> = {}

/** Variante suivante d'une famille : au hasard, mais jamais la précédente. */
export function nextVariant(family: Family, random = Math.random()): number {
  const count = HIT_VARIANTS[family].length
  const last = lastVariant[family]
  const index = last === undefined
    ? Math.floor(random * count)
    : (last + 1 + Math.floor(random * (count - 1))) % count
  lastVariant[family] = index
  return index
}

/** Son d'un coup automatique d'après son résultat (voir `battle.attack`). */
export function hitSfxFor(
  side: HitSide,
  hit: { damage: number, effect: 'super' | 'not' | 'normal', crit: 'critical' | 'weak' | 'normal' },
): HitSfxKind {
  if (hit.damage <= 0)
    return 'hitMiss'
  if (hit.crit === 'critical')
    return `${side}Crit`
  if (hit.effect === 'super')
    return `${side}Strong`
  if (hit.effect === 'not' || hit.crit === 'weak')
    return `${side}Weak`
  return `${side}Attack`
}

/** Percussion : montée immédiate (ou presque) puis extinction. */
function envelope(ctx: BaseAudioContext, at: number, duration: number, gain: number): GainNode {
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, at)
  env.gain.exponentialRampToValueAtTime(gain, at + 0.004)
  env.gain.exponentialRampToValueAtTime(0.001, at + duration)
  return env
}

function tone(ctx: BaseAudioContext, out: AudioNode, at: number, duration: number, from: number, to: number, wave: OscillatorType, gain: number): void {
  const osc = ctx.createOscillator()
  osc.type = wave
  osc.frequency.setValueAtTime(from, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + duration)
  osc.connect(envelope(ctx, at, duration, gain)).connect(out)
  osc.start(at)
  osc.stop(at + duration)
}

function burst(ctx: BaseAudioContext, out: AudioNode, at: number, duration: number, from: number, to: number, gain: number, q = 0.8): void {
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer(ctx)
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = q
  band.frequency.setValueAtTime(from, at)
  band.frequency.exponentialRampToValueAtTime(to, at + duration)
  src.connect(band).connect(envelope(ctx, at, duration, gain)).connect(out)
  src.start(at)
  src.stop(at + duration)
}

function strike(ctx: BaseAudioContext, out: AudioNode, at: number, r: Recipe, tune: number, level = 1): void {
  burst(ctx, out, at, r.duration * 0.6, r.noiseFreq * tune, r.noiseFreq * tune, r.noiseGain * level)
  tone(ctx, out, at, r.duration, r.freq[0] * tune, r.freq[1] * tune, r.wave, r.bodyGain * level)
  if (r.echo)
    strike(ctx, out, at + r.echo, { ...r, echo: undefined }, tune * 1.18, level * 0.6)
}

/** Joue un son de coup ; `volume` entre 0 et 1. */
export function playHitSfx(ctx: BaseAudioContext, destination: AudioNode, kind: HitSfxKind, volume: number): void {
  if (volume <= 0)
    return
  const out = ctx.createGain()
  out.gain.value = volume
  out.connect(destination)
  setTimeout(() => out.disconnect(), 700)

  const now = ctx.currentTime
  const tune = 0.92 + Math.random() * 0.16

  // Raté (esquive, coup absorbé) : un souffle, sans aucun impact.
  if (kind === 'hitMiss') {
    burst(ctx, out, now, 0.17, 600 * tune, 2800 * tune, 0.45, 1.6)
    return
  }

  const family: Family = kind.startsWith('hit')
    ? 'click'
    : kind.startsWith('player')
      ? 'player'
      : 'enemy'
  const r = HIT_VARIANTS[family][nextVariant(family)]
  const mine = family === 'player'

  if (kind.endsWith('Weak')) {
    // Coup mou : la même frappe étouffée, avec un « pof » qui s'affaisse.
    strike(ctx, out, now, {
      ...r,
      wave: 'sine',
      noiseFreq: r.noiseFreq * 0.35,
      echo: undefined,
    }, tune * 0.75, 0.7)
    burst(ctx, out, now + 0.02, 0.14, 620 * tune, 170 * tune, 0.3, 2.5)
    tone(ctx, out, now + 0.02, 0.13, (mine ? 230 : 160) * tune, (mine ? 120 : 80) * tune, 'sine', 0.22)
    return
  }

  // Le « toc » du doigt revient très souvent : un peu plus discret.
  const level = family === 'click'
    ? 0.75
    : kind.endsWith('Crit')
      ? 1.1
      : 1
  strike(ctx, out, now, r, tune, level)

  if (kind.endsWith('Strong')) {
    // Super efficace : un claquement clair par-dessus.
    burst(ctx, out, now, 0.06, 6000 * tune, 2200 * tune, 0.55, 0.7)
    tone(ctx, out, now + 0.015, 0.09, (mine ? 620 : 300) * tune, (mine ? 930 : 210) * tune, 'triangle', 0.2)
  }
  else if (kind === 'hitClickBig') {
    // Troisième coup d'une rafale : du poids sous le « toc ».
    tone(ctx, out, now, 0.14, 210 * tune, 70, 'sine', 0.4)
  }
  else if (kind.endsWith('Crit')) {
    // Critique : grosse caisse, craquement, puis un tintement (le tien) ou un « clong » (le sien).
    tone(ctx, out, now, 0.28, 170 * tune, 38, 'sine', 0.55)
    burst(ctx, out, now, 0.09, 7000 * tune, 900 * tune, 0.5, 0.6)
    if (mine) {
      tone(ctx, out, now + 0.05, 0.2, 1319 * tune, 1319 * tune, 'triangle', 0.17)
      tone(ctx, out, now + 0.11, 0.26, 1976 * tune, 1976 * tune, 'sine', 0.15)
    }
    else {
      tone(ctx, out, now + 0.04, 0.26, 233 * tune, 196 * tune, 'square', 0.12)
      tone(ctx, out, now + 0.04, 0.22, 330 * tune, 277 * tune, 'square', 0.09)
    }
  }
}

const HIT_KINDS = new Set<string>([
  'playerAttack',
  'playerStrong',
  'playerWeak',
  'playerCrit',
  'enemyAttack',
  'enemyStrong',
  'enemyWeak',
  'enemyCrit',
  'hitClick',
  'hitClickBig',
  'hitMiss',
] satisfies HitSfxKind[])

/** Vrai pour les sons de coups. */
export function isHitSfx(kind: string): kind is HitSfxKind {
  return HIT_KINDS.has(kind)
}
