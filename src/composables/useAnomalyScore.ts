import type { AnomalyScore, ScoreSection } from '~/utils/anomalyScore'
import { Howler } from 'howler'
import { createAnomalyScore } from '~/utils/anomalyScore'

/**
 * Musique de la cinématique de l'anomalie, soumise au réglage de la musique.
 * La musique du jeu est mise en pause pendant la séquence. Sans contexte audio
 * (SSR, tests, musique coupée) toutes les méthodes sont des no-op.
 *
 * Le contexte de Howler n'existe qu'après le premier son chargé : à défaut on
 * en crée un, ce qui évite une cinématique muette.
 */
export function useAnomalyScore() {
  const audio = useAudioStore()
  let score: AnomalyScore | null = null
  let ownCtx: AudioContext | null = null
  let paused = false

  function start() {
    if (import.meta.env.SSR || import.meta.env.VITEST || !audio.isMusicEnabled)
      return
    const AudioCtx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    let ctx: AudioContext | null = Howler.ctx ?? null
    let destination: AudioNode | null = Howler.masterGain ?? null
    if (!ctx || !destination) {
      if (!AudioCtx)
        return
      ownCtx ??= new AudioCtx()
      ctx = ownCtx
      destination = ctx.destination
    }
    ctx.resume().catch(() => {})
    audio.pauseMusic()
    paused = true
    score = createAnomalyScore(ctx, destination, () => audio.musicVolume)
  }

  function stop(fade = 1.5) {
    score?.stop(fade)
    score = null
    if (paused) {
      paused = false
      setTimeout(() => audio.resumeMusic(), fade * 1000)
    }
    if (ownCtx) {
      const c = ownCtx
      ownCtx = null
      setTimeout(() => c.close().catch(() => {}), fade * 1000 + 600)
    }
  }

  return {
    start,
    stop,
    section: (s: ScoreSection) => score?.section(s),
    hit: (power?: number) => score?.hit(power),
    riser: (seconds: number) => score?.riser(seconds),
  }
}
