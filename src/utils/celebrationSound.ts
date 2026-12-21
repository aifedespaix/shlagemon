import type { EvolutionVariant } from '~/utils/evolutionVariants'

/**
 * Sons synthétisés (Web Audio, aucun fichier) des scènes d'évolution et d'ultra
 * shiny. Volume et coupure suivent les réglages d'effets sonores.
 */
let ctx: AudioContext | null = null

function context(): AudioContext | null {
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

export function tone(freq: number, at = 0, dur = 0.2, type: OscillatorType = 'sine', gain = 0.1, to?: number) {
  const audio = useAudioStore()
  if (!audio.isSfxEnabled)
    return
  const a = context()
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

export function pulseTone(v: EvolutionVariant, i: number) {
  tone(midi(v.root + v.scale[i % 5] + (i > 4
    ? 12
    : 0)), 0, 0.25, v.wave, v.gain)
}

export function burstSweep(v: EvolutionVariant) {
  tone(200, 0, 0.5, v.wave, 0.06, 900)
}

/** Arpège qui s'accélère et grimpe d'octave pendant le rassemblement des éclats. */
export function gatherArp(v: EvolutionVariant, ms = 2600) {
  const n = 18
  let at = 0
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1)
    const step = (ms / 1000) * (0.12 + 0.88 * (1 - k) ** 1.6) / (n * 0.45)
    const f = midi(v.root + 12 + v.scale[i % 5] + Math.floor(i / 5) * 12 * 0.5)
    tone(f, at, 0.22, v.wave, v.gain * (0.6 + 0.6 * k), v.glide
      ? midi(v.root + 12 + v.scale[(i + 1) % 5])
      : undefined)
    at += Math.min(step, 0.3)
  }
}

/** Nappe qui monte pendant toute la montée en tension (volume et hauteur croissants). */
export function riser(ms: number, v: EvolutionVariant) {
  const audio = useAudioStore()
  if (!audio.isSfxEnabled)
    return
  const a = context()
  if (!a)
    return
  const dur = ms / 1000
  const t0 = a.currentTime
  const peak = 0.05 * audio.sfxVolume * 1.4
  ;[
    [
      midi(v.root - 12),
      midi(v.root + 12),
    ],
    [
      midi(v.root - 5),
      midi(v.root + 19),
    ],
  ].forEach(([from, to], i) => {
    const o = a.createOscillator()
    const g = a.createGain()
    o.type = i ? 'triangle' : 'sawtooth'
    o.frequency.setValueAtTime(from, t0)
    o.frequency.exponentialRampToValueAtTime(to, t0 + dur)
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + dur * 0.95)
    g.gain.linearRampToValueAtTime(0.0001, t0 + dur + 0.05)
    o.connect(g).connect(a.destination)
    o.start(t0)
    o.stop(t0 + dur + 0.1)
  })
}

/** Battement grave ; `k` (0 à 1) en augmente la force au fil de la montée. */
export function heartbeat(k: number) {
  tone(70, 0, 0.18, 'sine', 0.1 + 0.16 * k, 38)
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

export function expressJingle() {
  tone(midi(76), 0, 0.5, 'triangle', 0.1)
  tone(midi(83), 0.12, 0.7, 'triangle', 0.1)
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
  tone(midi(60), 0, 0.5, 'sawtooth', 0.05, midi(84))
  tone(midi(67), 0.05, 0.45, 'triangle', 0.05, midi(91))
  ;[72, 76, 79, 83, 86, 91, 95, 98].forEach((n, i) => {
    tone(midi(n), 0.3 + i * 0.07, 0.35, 'sine', 0.07)
    tone(midi(n + 12), 0.3 + i * 0.07 + 0.03, 0.2, 'triangle', 0.025)
  })
  tone(midi(103), 0.9, 1.1, 'sine', 0.06)
  tone(midi(84), 0.9, 1.1, 'sine', 0.05)
}
