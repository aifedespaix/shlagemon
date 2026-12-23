import type { SlipScore, SlipScoreMode } from '~/utils/slipRoadScore'
import { Howler } from 'howler'
import { keepAudioAwake } from '~/utils/audioAwake'
import { createSlipScore } from '~/utils/slipRoadScore'

/**
 * Musique de Slip Road, soumise au réglage de la musique. La musique du jeu est
 * mise en pause tant que le site est ouvert. Sans contexte audio (SSR, tests,
 * musique coupée) toutes les méthodes ne font rien. Même principe que
 * `useAnomalyScore`.
 */
export function useSlipRoadScore() {
  const audio = useAudioStore()
  let score: SlipScore | null = null
  let ownCtx: AudioContext | null = null
  let release: (() => void) | null = null
  let paused = false

  function start() {
    if (score || import.meta.env.SSR || import.meta.env.VITEST || !audio.isMusicEnabled)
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
    release = keepAudioAwake()
    audio.pauseMusic()
    paused = true
    score = createSlipScore(ctx, destination, () => audio.musicVolume)
  }

  function stop(fade = 1.5) {
    score?.stop(fade)
    score = null
    release?.()
    release = null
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
    mode: (m: SlipScoreMode) => score?.mode(m),
    pulse: (bpm: number) => score?.pulse(bpm),
    clang: () => score?.clang(),
    flatline: () => score?.flatline(),
    lastBell: () => score?.lastBell(),
    riser: (s: number) => score?.riser(s),
    thump: (p?: number) => score?.thump(p),
  }
}
