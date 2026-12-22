import type { AnomalyScore } from '~/utils/anomalyScore'
import { Howler } from 'howler'
import { createAnomalyScore } from '~/utils/anomalyScore'

/**
 * Son de la cinématique de l'anomalie : la musique suit le réglage de la
 * musique, les bruitages celui des effets. La musique du jeu est mise en pause
 * pendant la séquence. Sans contexte audio (SSR, tests, tout coupé) les
 * méthodes sont des no-op.
 *
 * Le contexte de Howler n'existe qu'après le premier son chargé : à défaut on
 * en crée un, ce qui évite une cinématique muette.
 */
export function useAnomalyScore(): AnomalyScore & { start: () => void } {
  const audio = useAudioStore()
  let score: AnomalyScore | null = null
  let ownCtx: AudioContext | null = null
  let paused = false

  function start() {
    if (import.meta.env.SSR || import.meta.env.VITEST)
      return
    if (!audio.isMusicEnabled && !audio.allows('anomaly'))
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
    score = createAnomalyScore(
      ctx,
      destination,
      () => audio.isMusicEnabled ? audio.musicVolume : 0,
      () => audio.allows('anomaly')
        ? audio.sfxVolume
        : 0,
    )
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
    cut: () => score?.cut(),
    music: (...args) => score?.music(...args),
    boom: () => score?.boom(),
    riser: beats => score?.riser(beats),
    tone: (...args) => score?.tone(...args),
    kick: (vol, at) => score?.kick(vol, at),
    snare: (vol, at) => score?.snare(vol, at),
    noise: (...args) => score?.noise(...args),
    anthem: (...args) => score?.anthem(...args),
    chant: (...args) => score?.chant(...args),
    clap: (vol, at) => score?.clap(vol, at),
    radio: (seconds, vol) => score?.radio(seconds, vol),
  }
}
