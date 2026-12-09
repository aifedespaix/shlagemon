/**
 * Procedural combat sounds, synthesised with the Web Audio API: no file to
 * download, and every hit sounds slightly different (random pitch).
 *
 * - `click`: dry, high "tock" for the player's manual hits.
 * - `playerAttack`: punchy "thwack" when the player's Shlagémon attacks.
 * - `enemyAttack`: heavier, lower thud when the enemy attacks.
 * - `loot*`: loot box opening (rumble, charge, burst, glitter, jingle per rarity).
 */
export type SynthSfxKind = 'click' | 'playerAttack' | 'enemyAttack' | LootSfxKind

/**
 * Loot box sounds. `lootTick` (rumble), `lootCharge`/`lootChargeBig` (rising
 * sweep before the lid pops), `lootBurst` (the pop), `lootSparkle` (glitter)
 * and one jingle per rarity, richer and longer as rarity rises.
 */
export type LootSfxKind = 'lootTick' | 'lootCharge' | 'lootChargeBig' | 'lootBurst' | 'lootSparkle' | 'lootNormal' | 'lootRare' | 'lootEpic' | 'lootLegendary'

interface SynthRecipe {
  /** Start and end frequency of the pitched body (Hz). */
  readonly freq: readonly [number, number]
  /** Oscillator waveform of the body. */
  readonly wave: OscillatorType
  /** Centre frequency of the noise "impact" band-pass filter (Hz). */
  readonly noiseFreq: number
  /** Total duration (s). */
  readonly duration: number
  /** Relative loudness of the noise and of the body. */
  readonly noiseGain: number
  readonly bodyGain: number
}

const RECIPES: Record<'click' | 'playerAttack' | 'enemyAttack', SynthRecipe> = {
  click: {
    freq: [900, 260],
    wave: 'triangle',
    noiseFreq: 3200,
    duration: 0.07,
    noiseGain: 0.5,
    bodyGain: 0.45,
  },
  playerAttack: {
    freq: [320, 90],
    wave: 'square',
    noiseFreq: 1800,
    duration: 0.12,
    noiseGain: 0.6,
    bodyGain: 0.25,
  },
  enemyAttack: {
    freq: [180, 55],
    wave: 'sawtooth',
    noiseFreq: 900,
    duration: 0.16,
    noiseGain: 0.55,
    bodyGain: 0.3,
  },
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>()

/** Short white-noise buffer, created once per audio context. */
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseCache.get(ctx)
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.2), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++)
      data[i] = Math.random() * 2 - 1
    noiseCache.set(ctx, buffer)
  }
  return buffer
}

interface Note {
  /** Start offset (s). */
  readonly at: number
  /** Frequency (Hz), glides to `to` when given. */
  readonly f: number
  readonly to?: number
  /** Duration (s). */
  readonly d: number
  readonly wave?: OscillatorType
  /** Relative gain, default 0.3. */
  readonly g?: number
}

/** Semitones above A4 (440 Hz). */
const hz = (semi: number) => 440 * 2 ** (semi / 12)

function bus(ctx: BaseAudioContext, destination: AudioNode, volume: number, ttl: number) {
  const node = ctx.createGain()
  node.gain.value = volume
  node.connect(destination)
  setTimeout(() => node.disconnect(), (ttl + 0.3) * 1000)
  return node
}

function note(ctx: BaseAudioContext, dest: AudioNode, n: Note): void {
  const start = ctx.currentTime + n.at
  const end = start + n.d
  const osc = ctx.createOscillator()
  osc.type = n.wave ?? 'triangle'
  osc.frequency.setValueAtTime(n.f, start)
  if (n.to)
    osc.frequency.exponentialRampToValueAtTime(n.to, end)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, start)
  env.gain.exponentialRampToValueAtTime(n.g ?? 0.3, start + Math.min(0.012, n.d / 3))
  env.gain.exponentialRampToValueAtTime(0.0001, end)
  osc.connect(env).connect(dest)
  osc.start(start)
  osc.stop(end + 0.02)
}

/** Filtered noise whose centre frequency glides from `from` to `to`. */
function sweep(ctx: BaseAudioContext, dest: AudioNode, at: number, d: number, from: number, to: number, g: number, q = 1.2): void {
  const start = ctx.currentTime + at
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer(ctx)
  src.loop = true
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = q
  band.frequency.setValueAtTime(from, start)
  band.frequency.exponentialRampToValueAtTime(to, start + d)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, start)
  env.gain.exponentialRampToValueAtTime(g, start + d * 0.85)
  env.gain.exponentialRampToValueAtTime(0.0001, start + d)
  src.connect(band).connect(env).connect(dest)
  src.start(start)
  src.stop(start + d + 0.02)
}

/** Bright "ting"s scattered over a span, rising in pitch: glitter. */
function glitter(ctx: BaseAudioContext, dest: AudioNode, at: number, span: number, count: number, g: number): void {
  for (let i = 0; i < count; i++) {
    const semi = 24 + Math.floor(Math.random() * 14)
    note(ctx, dest, {
      at: at + (i / count) * span + Math.random() * 0.04,
      f: hz(semi),
      d: 0.12 + Math.random() * 0.1,
      g: g * (0.6 + Math.random() * 0.4),
    })
  }
}

/** Arpeggio then sustained chord, each voice slightly doubled for width. */
function jingle(ctx: BaseAudioContext, dest: AudioNode, semis: number[], step: number, wave: OscillatorType, g: number, tail: number): void {
  semis.forEach((s, i) => {
    note(ctx, dest, {
      at: i * step,
      f: hz(s),
      d: i === semis.length - 1
        ? tail
        : step * 2.2,
      wave,
      g,
    })
    note(ctx, dest, {
      at: i * step,
      f: hz(s + 12) * 1.003,
      d: step * 1.6,
      wave: 'sine',
      g: g * 0.6,
    })
  })
}

const LOOT_PLAYERS: Record<LootSfxKind, (ctx: BaseAudioContext, dest: AudioNode, volume: number) => void> = {
  lootTick: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.2)
    note(ctx, o, {
      at: 0,
      f: 140 * (0.9 + Math.random() * 0.2),
      to: 60,
      d: 0.1,
      wave: 'sine',
      g: 0.7,
    })
    sweep(ctx, o, 0, 0.06, 1200, 500, 0.25)
  },
  lootCharge: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.2)
    sweep(ctx, o, 0, 1.0, 300, 2800, 0.5)
    note(ctx, o, {
      at: 0,
      f: 160,
      to: 520,
      d: 1.0,
      wave: 'triangle',
      g: 0.14,
    })
  },
  lootChargeBig: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 2.2)
    sweep(ctx, o, 0, 2.0, 200, 4200, 0.6)
    note(ctx, o, {
      at: 0,
      f: 110,
      to: 880,
      d: 2.0,
      wave: 'sawtooth',
      g: 0.1,
    })
    note(ctx, o, {
      at: 0.3,
      f: 165,
      to: 1320,
      d: 1.7,
      wave: 'triangle',
      g: 0.1,
    })
  },
  lootBurst: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.8)
    note(ctx, o, {
      at: 0,
      f: 220,
      to: 45,
      d: 0.35,
      wave: 'sine',
      g: 0.9,
    })
    sweep(ctx, o, 0, 0.25, 6000, 700, 0.8, 0.7)
    glitter(ctx, o, 0.04, 0.3, 4, 0.12)
  },
  lootSparkle: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.6)
    glitter(ctx, o, 0, 0.3, 3, 0.18)
  },
  // Commun : deux notes sobres.
  lootNormal: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.5)
    jingle(ctx, o, [3, 7], 0.08, 'triangle', 0.3, 0.28)
  },
  // Rare : arpège de trois notes et un peu de paillettes.
  lootRare: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.9)
    jingle(ctx, o, [3, 7, 10], 0.085, 'triangle', 0.3, 0.45)
    glitter(ctx, o, 0.2, 0.3, 3, 0.1)
  },
  // Épique : arpège sur deux octaves, accord tenu, pluie de paillettes.
  lootEpic: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.5)
    jingle(ctx, o, [3, 7, 10, 15, 19], 0.08, 'square', 0.16, 0.8)
    note(ctx, o, {
      at: 0.4,
      f: hz(-9),
      d: 0.9,
      wave: 'sawtooth',
      g: 0.12,
    })
    glitter(ctx, o, 0.3, 0.7, 7, 0.14)
  },
  // Légendaire : fanfare complète, basse, accord majeur et pluie de paillettes.
  lootLegendary: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 3)
    jingle(ctx, o, [3, 7, 10, 15, 19, 22, 27], 0.09, 'square', 0.16, 1.6)
    ;[3, 7, 10, 15].forEach(s => note(ctx, o, {
      at: 0.65,
      f: hz(s - 12),
      d: 1.9,
      wave: 'sawtooth',
      g: 0.09,
    }))
    note(ctx, o, {
      at: 0,
      f: hz(-21),
      to: hz(-33),
      d: 0.6,
      wave: 'sine',
      g: 0.8,
    })
    sweep(ctx, o, 0.5, 1.4, 3000, 9000, 0.25, 2)
    glitter(ctx, o, 0.4, 1.6, 16, 0.14)
  },
}

/**
 * Plays one synthesised sound.
 *
 * @param ctx - Audio context to play in.
 * @param destination - Node to connect to (usually the master gain).
 * @param kind - Which sound to play.
 * @param volume - Volume between 0 and 1.
 */
export function playSynthSfx(
  ctx: BaseAudioContext,
  destination: AudioNode,
  kind: SynthSfxKind,
  volume: number,
): void {
  if (volume <= 0)
    return
  if (kind in LOOT_PLAYERS) {
    LOOT_PLAYERS[kind as LootSfxKind](ctx, destination, volume)
    return
  }
  const recipe = RECIPES[kind as keyof typeof RECIPES]
  const now = ctx.currentTime
  const end = now + recipe.duration
  const detune = 0.85 + Math.random() * 0.3

  const out = ctx.createGain()
  out.gain.value = volume
  out.connect(destination)

  // Impact : bruit filtré très court
  const noise = ctx.createBufferSource()
  noise.buffer = noiseBuffer(ctx)
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = recipe.noiseFreq * detune
  band.Q.value = 0.8
  const noiseEnv = ctx.createGain()
  noiseEnv.gain.setValueAtTime(recipe.noiseGain, now)
  noiseEnv.gain.exponentialRampToValueAtTime(0.001, now + recipe.duration * 0.6)
  noise.connect(band).connect(noiseEnv).connect(out)

  // Corps : oscillateur dont la hauteur chute (effet « coup »)
  const osc = ctx.createOscillator()
  osc.type = recipe.wave
  osc.frequency.setValueAtTime(recipe.freq[0] * detune, now)
  osc.frequency.exponentialRampToValueAtTime(recipe.freq[1] * detune, end)
  const bodyEnv = ctx.createGain()
  bodyEnv.gain.setValueAtTime(0.0001, now)
  bodyEnv.gain.exponentialRampToValueAtTime(recipe.bodyGain, now + 0.005)
  bodyEnv.gain.exponentialRampToValueAtTime(0.001, end)
  osc.connect(bodyEnv).connect(out)

  noise.start(now)
  noise.stop(end)
  osc.start(now)
  osc.stop(end)
  osc.onended = () => out.disconnect()
}
