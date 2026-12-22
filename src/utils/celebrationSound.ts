import type { SoundCategory } from '~/data/soundCategories'
import type { EvolutionVariant } from '~/utils/evolutionVariants'

/**
 * Sons synthétisés (Web Audio, aucun fichier) des scènes d'évolution et d'ultra
 * shiny. Volume et coupure suivent les réglages d'effets sonores.
 */
let ctx: AudioContext | null = null

export function audioContext(): AudioContext | null {
  if (typeof window === 'undefined' || import.meta.env.VITEST)
    return null
  const C = window.AudioContext ?? (window as any).webkitAudioContext
  if (!C)
    return null
  ctx ??= new C()
  if (ctx!.state === 'suspended')
    void ctx!.resume()
  return ctx
}

export const midi = (n: number) => 440 * 2 ** ((n - 69) / 12)

export function tone(freq: number, at = 0, dur = 0.2, type: OscillatorType = 'sine', gain = 0.1, to?: number, category: SoundCategory = 'evolution') {
  const audio = useAudioStore()
  if (!audio.allows(category))
    return
  const a = audioContext()
  if (!a)
    return
  const o = a.createOscillator()
  const g = a.createGain()
  const t0 = a.currentTime + at
  const peak = gain * audio.sfxVolume * 1.4
  o.type = type
  o.frequency.setValueAtTime(freq, t0)
  if (to)
    o.frequency.exponentialRampToValueAtTime(to, t0 + dur)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t0 + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  o.connect(g).connect(a.destination)
  o.start(t0)
  o.stop(t0 + dur + 0.05)
}

/** « Ton » de la montée : de plus en plus aigu et fort (k de 0 à 1), par paliers de gamme. */
export function pulseTone(v: EvolutionVariant, i: number, k = 0) {
  const note = v.root + 12 + v.scale[i % 5]! + Math.floor(i / 5) * 5
  tone(midi(note), 0, 0.14, v.wave, v.gain * (0.9 + 1.8 * k))
}

export function burstSweep(v: EvolutionVariant) {
  tone(200, 0, 0.5, v.wave, 0.06, 900)
}

/** Course ascendante très rapide pendant le rassemblement, qui s'arrête net avant la révélation. */
export function gatherArp(v: EvolutionVariant, ms = 1300) {
  const n = 16
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1)
    const at = (ms / 1000) * (1 - (1 - k) ** 1.5) * 0.95
    const f = midi(v.root + 24 + v.scale[i % 5]! + Math.floor(i / 5) * 12)
    tone(f, at, 0.12, v.wave, v.gain * (1.4 + 1.4 * k))
  }
  tone(midi(v.root + 12), 0, ms / 1000, 'sawtooth', 0.04, midi(v.root + 48))
}

/** Battement grave ; `k` (0 à 1) en augmente la force au fil de la montée. */
export function heartbeat(k: number) {
  tone(70, 0, 0.14, 'sine', 0.08 + 0.2 * k, 38)
}

export function revealChord(v: EvolutionVariant) {
  tone(60, 0, 0.9, 'sine', 0.22, 30)
  v.chord.forEach((o, i) => {
    tone(midi(v.root + o), i * 0.12, 2.8, 'triangle', 0.09)
    tone(midi(v.root + 12 + o), i * 0.12 + 0.2, 2.8, 'triangle', 0.07)
    tone(midi(v.root + 24 + o), i * 0.12 + 0.5, 2.2, 'sine', 0.05)
  })
  ;[0, 4, 7, 12, 16, 19, 24].forEach((o, i) => tone(midi(v.root + 36 + o), 0.6 + i * 0.09, 0.6, 'sine', 0.03))
}

/**
 * Évolution en série (bandeau) : petite montée qui vibre, puis « ta-ding »
 * scintillant au moment de la nouvelle forme (`revealMs`).
 */
export function expressEvolutionSfx(v: EvolutionVariant, revealMs: number) {
  const n = 6
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1)
    tone(midi(v.root + 12 + v.scale[i % 5]! + Math.floor(i / 5) * 12), k * (revealMs / 1000) * 0.85, 0.1, v.wave, v.gain * (1 + k))
  }
  const at = revealMs / 1000
  tone(90, at, 0.3, 'sine', 0.14, 40)
  v.chord.forEach((o, i) => tone(midi(v.root + 24 + o), at + i * 0.05, 0.8, 'triangle', 0.08))
  ;[0, 7, 12, 19].forEach((o, i) => tone(midi(v.root + 36 + o), at + 0.16 + i * 0.07, 0.35, 'sine', 0.045))
}

export function expressJingle(category: SoundCategory = 'evolution') {
  tone(midi(76), 0, 0.5, 'triangle', 0.1, undefined, category)
  tone(midi(83), 0.12, 0.7, 'triangle', 0.1, undefined, category)
}

export function alarm(i: number) {
  tone(i % 2
    ? 520
    : 760, 0, 0.22, 'square', 0.06)
}

export function doorsOpen() {
  tone(120, 0, 0.9, 'sawtooth', 0.07, 60)
}

export function scanBlips(durationMs: number) {
  for (let i = 0; i < 14; i++)
    tone(500 + i * 60, i * (durationMs / 14000), 0.08, 'square', 0.04)
}

export function bells(at = 0, n = 8) {
  for (let i = 0; i < n; i++)
    tone(midi(76 + [0, 4, 7, 12, 7, 16, 12, 19][i % 8]), at + i * 0.11, 0.5, 'sine', 0.07)
}

export function ultraChord() {
  ;[72, 76, 79, 84].forEach(n => tone(midi(n), 0, 1.8, 'sine', 0.08))
}

/**
 * Bruitage de l'ultra shiny (rencontre ou capture) : un glissando qui monte,
 * puis un arpège arc-en-ciel en pentatonique et une note aiguë qui scintille.
 * Distinct du cri du shiny classique.
 */
export function ultraShinySfx() {
  tone(midi(60), 0, 0.5, 'sawtooth', 0.05, midi(84), 'shiny')
  tone(midi(67), 0.05, 0.45, 'triangle', 0.05, midi(91), 'shiny')
  ;[72, 76, 79, 83, 86, 91, 95, 98].forEach((n, i) => {
    tone(midi(n), 0.3 + i * 0.07, 0.35, 'sine', 0.07, undefined, 'shiny')
    tone(midi(n + 12), 0.3 + i * 0.07 + 0.03, 0.2, 'triangle', 0.025, undefined, 'shiny')
  })
  tone(midi(103), 0.9, 1.1, 'sine', 0.06, undefined, 'shiny')
  tone(midi(84), 0.9, 1.1, 'sine', 0.05, undefined, 'shiny')
}
