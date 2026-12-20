/** Une réplique ou un événement de table (tarot, poker). */
export interface TableTalk {
  /** Personnage qui parle ; `null` pour un événement de table. */
  id: string | null
  name: string
  text: string
  at: number
}

const MAX_LOG = 60

/**
 * Paroles d'une table de jeu : la dernière reste affichée jusqu'à la suivante, un
 * historique garde les précédentes, et `settle` laisse le temps de lire avant que le
 * personnage suivant ne joue (un tap sur la bulle passe la pause avec `skip`).
 * Le temps de lecture est un vrai délai, pas une animation : il ne dépend pas de la
 * préférence « réduire les animations ».
 */
export function useTableTalk() {
  const current = ref<TableTalk | null>(null)
  const log = ref<TableTalk[]>([])
  let release: (() => void) | null = null

  function say(id: string | null, name: string, text: string) {
    const entry = {
      id,
      name,
      text,
      at: Date.now(),
    }
    current.value = entry
    log.value = [entry, ...log.value].slice(0, MAX_LOG)
  }

  /** Durée de lecture souhaitée pour un texte, bornée. */
  function readMs(text: string): number {
    return Math.min(4200, Math.max(1300, 700 + text.length * 45))
  }

  /** Attend que la dernière parole ait pu être lue. */
  function settle(): Promise<void> {
    const c = current.value
    if (!c)
      return Promise.resolve()
    const remaining = c.at + readMs(c.text) - Date.now()
    if (remaining <= 0)
      return Promise.resolve()
    return new Promise<void>((resolve) => {
      const timer = setTimeout(done, remaining)
      function done() {
        clearTimeout(timer)
        release = null
        resolve()
      }
      release = done
    })
  }

  function skip() {
    release?.()
  }

  function clear() {
    current.value = null
    log.value = []
    release?.()
  }

  return {
    current,
    log,
    say,
    settle,
    skip,
    clear,
    waiting: computed(() => !!release),
  }
}
