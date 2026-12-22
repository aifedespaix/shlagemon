import type { ComputedRef, InjectionKey, Ref } from 'vue'
import type { useAnomalyScore } from '~/composables/useAnomalyScore'
import { BEAT_SECONDS } from '~/utils/anomalyScore'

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
  const timers = new Set<ReturnType<typeof setTimeout>>()
  const intervals = new Set<ReturnType<typeof setInterval>>()

  function clear() {
    timers.forEach(clearTimeout)
    intervals.forEach(clearInterval)
    timers.clear()
    intervals.clear()
  }
  /** Exécute `fn` dans `beats` temps. */
  function at(beats: number, fn: () => void) {
    const timer = setTimeout(() => {
      timers.delete(timer)
      fn()
    }, beats * BEAT_SECONDS * 1000)
    timers.add(timer)
  }
  /** Répète `fn` jusqu'à ce qu'elle rende `false`. */
  function every(ms: number, fn: () => boolean | void) {
    const interval = setInterval(() => {
      if (fn() === false) {
        clearInterval(interval)
        intervals.delete(interval)
      }
    }, ms)
    intervals.add(interval)
  }
  /** Avance de 0 à 1 en `beats` temps. */
  function ramp(beats: number, fn: (p: number) => void) {
    const start = performance.now()
    every(50, () => {
      const p = Math.min(1, (performance.now() - start) / (beats * BEAT_SECONDS * 1000))
      fn(p)
      return p < 1
    })
  }
  /** Voix « gromelot » d'un personnage, au débit de `text`. */
  function babble(text: string, beats: number, pitch: number, band?: number) {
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
    tick,
  }
}
