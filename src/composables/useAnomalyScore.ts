import type { AnomalyScore } from '~/utils/anomalyScore'
import { Howler } from 'howler'
import { createAnomalyScore } from '~/utils/anomalyScore'
import { keepAudioAwake } from '~/utils/audioAwake'
import { isLowPowerDevice } from '~/utils/lowPower'

/**
 * Son de la cinématique de l'anomalie : la musique suit le réglage de la
 * musique, les bruitages celui des effets. La musique du jeu est mise en pause
 * pendant la séquence. Sans contexte audio (SSR, tests, tout coupé) les
 * méthodes sont des no-op.
 *
 * Le contexte de Howler n'existe qu'après le premier son chargé : à défaut on
 * en crée un, ce qui évite une cinématique muette.
 */
export function useAnomalyScore(): AnomalyScore & {
  start: () => void
  /** Fige ou relance tout le son, notes déjà programmées comprises. */
  hold: (on: boolean) => void
  /** Relance le son si le navigateur l'a coupé (appel, autre appli…). */
  wake: () => void
} {
  const audio = useAudioStore()
  let score: AnomalyScore | null = null
  let ownCtx: AudioContext | null = null
  let current: AudioContext | null = null
  let release: (() => void) | null = null
  let held = false
  let watchdog: ReturnType<typeof setInterval> | undefined
  let paused = false

  // Un changement de zone ou de dialogue peut lancer un autre morceau par-dessus.
  watch(() => audio.currentMusic, () => {
    if (paused)
      audio.pauseMusic()
  }, { flush: 'sync' })

  /** Le contexte suit `held`, quoi qu'en décide le navigateur. */
  function wake() {
    if (!current || current.state === 'closed')
      return
    if (held && current.state === 'running')
      current.suspend().catch(() => {})
    else if (!held && current.state !== 'running')
      current.resume().catch(() => {})
  }

  /**
   * Un téléphone débordé peut laisser le contexte « en marche » mais figé :
   * l'heure n'avance plus, tout est muet. On le relance.
   */
  function watchFreeze() {
    let last = -1
    watchdog = setInterval(() => {
      const ctx = current
      if (!ctx || held)
        return
      if (ctx.state === 'running' && ctx.currentTime === last)
        ctx.suspend().then(() => wake()).catch(() => {})
      else
        wake()
      last = ctx.currentTime
    }, 1000)
  }

  function hold(on: boolean) {
    held = on
    wake()
  }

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
    current = ctx
    ctx.addEventListener('statechange', wake)
    wake()
    watchFreeze()
    release = keepAudioAwake()
    audio.pauseMusic()
    paused = true
    score = createAnomalyScore(
      ctx,
      destination,
      () => audio.isMusicEnabled ? audio.musicVolume : 0,
      () => audio.allows('anomaly')
        ? audio.sfxVolume
        : 0,
      isLowPowerDevice(),
    )
  }

  function stop(fade = 1.5) {
    hold(false)
    current?.removeEventListener('statechange', wake)
    current = null
    clearInterval(watchdog)
    release?.()
    release = null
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
    hold,
    wake,
    stop,
    cut: () => score?.cut(),
    music: (...args) => score?.music(...args),
    boom: () => score?.boom(),
    riser: beats => score?.riser(beats),
    tone: (...args) => score?.tone(...args),
    kick: (vol, at) => score?.kick(vol, at),
    snare: (vol, at) => score?.snare(vol, at),
    noise: (...args) => score?.noise(...args),
    anthem: () => score?.anthem(),
    rise: beat => score?.rise(beat),
    fall: () => score?.fall(),
    fill: () => score?.fill(),
    chant: (...args) => score?.chant(...args),
    clap: (vol, at) => score?.clap(vol, at),
    radio: (seconds, vol) => score?.radio(seconds, vol),
  }
}
