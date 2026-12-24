/** Coups de marteau d'une fabrication. */
export const CRAFT_HITS = 3

/**
 * Une fabrication à l'Établi : la barre se remplit, le marteau tape, et l'action
 * n'a lieu qu'à la fin. Quitter en cours de route ne consomme donc rien.
 * Animations réduites : tout de suite, avec la seule cloche.
 */
export function useCraftWork(duration: number) {
  const audio = useAudioStore()
  const reduced = useReducedMotion()
  const working = ref(false)
  let finish: (() => void) | null = null
  let hits = 0

  const hammer = useIntervalFn(() => {
    if (++hits >= CRAFT_HITS)
      return end()
    audio.playSynthSfx('craftHammer')
  }, duration / CRAFT_HITS, { immediate: false })

  function end() {
    hammer.pause()
    working.value = false
    audio.playSynthSfx('craftDone')
    finish?.()
  }

  function start(action: () => void) {
    if (working.value)
      return
    finish = action
    if (reduced.value)
      return end()
    hits = 0
    working.value = true
    audio.playSynthSfx('craftHammer')
    hammer.resume()
  }

  return { working, duration, start }
}
