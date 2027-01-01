import type { InjectionKey } from 'vue'
import type { AnomalyScore } from '~/utils/anomalyScore'
import { Howler } from 'howler'
import { createAnomalyScore } from '~/utils/anomalyScore'
import { keepAudioAwake } from '~/utils/audioAwake'
import { isLowPowerDevice } from '~/utils/lowPower'

/**
 * Fourni par un écran dont les petites scènes suivent les réglages de son du
 * joueur, au lieu d'être entendues quoi qu'il ait coupé.
 */
export const SCORE_FOLLOWS_SETTINGS: InjectionKey<boolean> = Symbol('score-follows-settings')

/** Part du volume de la musique gardée sous une scène qui suit les réglages. */
const UNDER_SCENE = 0.45
/** Durée de l'accord du titre : il est dans une autre tonalité que la musique. */
const TITLE_SECONDS = 3

/**
 * Son de la cinématique de l'anomalie. Il est obligatoire : il joue à son propre
 * volume, même musique et effets coupés, sans lire ni changer les réglages du
 * joueur. La musique du jeu est mise en pause pendant la séquence ; avec
 * `SCORE_FOLLOWS_SETTINGS`, elle reste dessous, en sourdine. Sans contexte
 * audio (SSR, tests) les méthodes sont des no-op.
 *
 * Le contexte de Howler n'existe qu'après le premier son chargé : à défaut on
 * en crée un, ce qui évite une cinématique muette.
 */
export function useAnomalyScore(options: { precompute?: boolean } = {}): AnomalyScore & {
  start: () => void
  /** Fige ou relance tout le son, notes déjà programmées comprises. */
  hold: (on: boolean) => void
  /** Relance le son si le navigateur l'a coupé (appel, autre appli…). */
  wake: () => void
} {
  const audio = useAudioStore()
  const follows = inject(SCORE_FOLLOWS_SETTINGS, false)
  const level = () => audio.allows('village')
    ? audio.sfxVolume
    : 0
  let out: GainNode | null = null
  watch(level, (value) => {
    if (out)
      out.gain.value = value
  })
  let score: AnomalyScore | null = null
  let ownCtx: AudioContext | null = null
  let current: AudioContext | null = null
  let release: (() => void) | null = null
  let held = false
  let watchdog: ReturnType<typeof setInterval> | undefined
  let paused = false
  let titleTimer: ReturnType<typeof setTimeout> | undefined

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
    if (follows) {
      out = ctx.createGain()
      out.gain.value = level()
      out.connect(destination)
      destination = out
    }
    current = ctx
    ctx.addEventListener('statechange', wake)
    wake()
    watchFreeze()
    release = keepAudioAwake()
    if (follows) {
      audio.duckMusic(UNDER_SCENE)
    }
    else {
      audio.pauseMusic()
      paused = true
    }
    score = createAnomalyScore(
      ctx,
      destination,
      isLowPowerDevice(),
      false,
      options.precompute,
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
    if (out) {
      const last = out
      out = null
      clearTimeout(titleTimer)
      audio.duckMusic(1, Math.max(fade, 0.4))
      setTimeout(() => last.disconnect(), fade * 1000 + 600)
    }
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

  /** Le titre tombe : la musique s'efface le temps de son accord. */
  function boom() {
    score?.boom()
    if (!out)
      return
    audio.duckMusic(0, 0.15)
    clearTimeout(titleTimer)
    titleTimer = setTimeout(() => audio.duckMusic(UNDER_SCENE, 1.2), TITLE_SECONDS * 1000)
  }

  return {
    start,
    hold,
    wake,
    stop,
    mix: (...args) => score?.mix(...args),
    duck: seconds => score?.duck(seconds),
    cut: () => score?.cut(),
    music: (...args) => score?.music(...args),
    boom,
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
