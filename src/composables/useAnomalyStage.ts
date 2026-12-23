import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { useAnomalyScore } from '~/composables/useAnomalyScore'
import { BEAT_SECONDS } from '~/utils/anomalyScore'
import { speechTimes } from '~/utils/anomalySpeech'

/** Délai entre deux mots qui claquent à l'écran. */
export const WORD_SECONDS = 0.13

/** Un Shlagémon du joueur appelé dans la cinématique. */
export interface CrewMember {
  id: string
  shiny: boolean
  ultra: boolean
}

/** Ce que la cinématique de l'anomalie prête à chacune de ses scènes. */
export interface AnomalyStage {
  /** Figée : question posée, ou jeu passé en arrière-plan. */
  paused: Readonly<Ref<boolean>>
  score: ReturnType<typeof useAnomalyScore>
  reduced: Readonly<Ref<boolean>>
  landscape: Readonly<Ref<boolean>>
  /** Revue depuis l'aide : ne change rien à la partie. */
  replay: boolean
  /** Shlagémons du joueur, le principal d'abord, puis les plus forts. */
  crew: ComputedRef<CrewMember[]>
  heroName: ComputedRef<string>
  averageLevel: ComputedRef<number>
  /** Éclair de couleur plein écran. */
  burst: (color?: string) => void
  shake: () => void
  /** Halo violet au bord de l'écran, sur le temps. */
  pulse: () => void
  /** Coup sourd, secousse et halo. */
  impact: () => void
  next: () => void
  finish: () => void
  canFight: ComputedRef<boolean>
}

const KEY: InjectionKey<AnomalyStage> = Symbol('anomaly-stage')

export function provideAnomalyStage(stage: AnomalyStage) {
  provide(KEY, stage)
}

/**
 * Outils d'une scène : la mise en scène est comptée en temps de la musique, et
 * tout ce qui est programmé s'arrête avec la scène.
 */
export function useAnomalyScene() {
  const stage = inject(KEY)
  if (!stage)
    throw new Error('useAnomalyScene : scène hors de la cinématique')
  const { score } = stage
  /** Rendez-vous de la scène, en ms de son horloge, qui s'arrête en pause. */
  const cues = new Map<symbol, { due: number, fn: () => void, timer?: ReturnType<typeof setTimeout> }>()
  let lost = 0
  let pausedAt = 0
  const intervals = new Set<ReturnType<typeof setInterval>>()

  /** Millisecondes hors pauses. */
  function now() {
    return (stage!.paused.value
      ? pausedAt
      : performance.now()) - lost
  }
  function arm(id: symbol) {
    const cue = cues.get(id)!
    cue.timer = setTimeout(() => {
      cues.delete(id)
      cue.fn()
    }, Math.max(0, cue.due - now()))
  }
  watch(stage.paused, (on) => {
    if (on) {
      pausedAt = performance.now()
      cues.forEach(cue => clearTimeout(cue.timer))
      return
    }
    lost += performance.now() - pausedAt
    cues.forEach((_, id) => arm(id))
  }, { flush: 'sync' })

  function clear() {
    cues.forEach(cue => clearTimeout(cue.timer))
    intervals.forEach(clearInterval)
    cues.clear()
    intervals.clear()
  }
  /** Exécute `fn` dans `beats` temps. */
  function at(beats: number, fn: () => void) {
    const id = Symbol('cue')
    cues.set(id, { due: now() + beats * BEAT_SECONDS * 1000, fn })
    if (!stage!.paused.value)
      arm(id)
  }
  /** Répète `fn` jusqu'à ce qu'elle rende `false`. */
  function every(ms: number, fn: () => boolean | void) {
    const interval = setInterval(() => {
      if (stage!.paused.value)
        return
      if (fn() === false) {
        clearInterval(interval)
        intervals.delete(interval)
      }
    }, ms)
    intervals.add(interval)
  }
  /** Avance de 0 à 1 en `beats` temps. */
  function ramp(beats: number, fn: (p: number) => void) {
    const start = now()
    every(50, () => {
      const p = Math.min(1, (now() - start) / (beats * BEAT_SECONDS * 1000))
      fn(p)
      return p < 1
    })
  }
  /** Voix « gromelot » d'un personnage, au débit de `text`. */
  function babble(text: string, beats: number, pitch: number, band?: number) {
    score.duck(beats * BEAT_SECONDS)
    const syllables = Math.max(3, Math.round(text.length / 4))
    for (let i = 0; i < syllables; i++) {
      score.tone(pitch + (text.charCodeAt((i * 4) % text.length) % 8), 0.09, {
        type: 'square',
        vol: band
          ? 0.16
          : 0.06,
        cutoff: 1800,
        wet: 0.1,
        band,
      }, i * beats * BEAT_SECONDS / syllables)
    }
  }
  /**
   * Voix lettre par lettre, calée sur `AnomalySpoken` (même texte, même durée).
   * `talk` : petite voix bougonne ; `murmur` : souffle grave qui résonne.
   */
  function speak(text: string, seconds: number, pitch: number, mood: 'talk' | 'murmur' = 'talk') {
    score.duck(seconds)
    const times = speechTimes(text, seconds)
    ;[...text].forEach((char, i) => {
      if (!/[\p{L}\d]/u.test(char))
        return
      const vowel = /[aeiouyàâéèêëîïôöùûü]/i.test(char)
      // La même lettre donne toujours la même note : on finit par « entendre » les mots.
      const note = pitch + char.toLowerCase().charCodeAt(0) % 7 + (vowel
        ? 3
        : 0)
      if (mood === 'murmur') {
        score.tone(note, 0.3, {
          vol: 0.13,
          attack: 0.05,
          cutoff: 1100,
          wet: 0.9,
          to: note - 2,
        }, times[i])
        score.tone(note + 12.3, 0.2, {
          type: 'triangle',
          vol: 0.05,
          attack: 0.05,
          wet: 0.9,
        }, times[i])
        return
      }
      score.tone(note, vowel
        ? 0.085
        : 0.045, {
        type: 'square',
        vol: 0.11,
        cutoff: 1700,
        wet: 0.12,
        to: note + (vowel
          ? 1.5
          : -2),
      }, times[i])
    })
  }
  /** Un déclic par mot, au rythme de `AnomalyWords`. */
  function tick(text: string, midi = 62) {
    text.split(' ').forEach((_, i) => {
      score.tone(midi + (i % 3) * 5, 0.07, { type: 'square', vol: 0.09, cutoff: 2600 }, i * WORD_SECONDS)
      score.kick(0.16, i * WORD_SECONDS)
    })
  }
  onBeforeUnmount(clear)
  return {
    ...stage,
    at,
    every,
    ramp,
    clear,
    babble,
    speak,
    tick,
  }
}
