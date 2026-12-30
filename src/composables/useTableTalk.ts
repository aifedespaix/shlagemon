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
 * historique garde les précédentes. Le jeu n'attend pas qu'on ait fini de lire.
 */
export function useTableTalk() {
  const current = ref<TableTalk | null>(null)
  const log = ref<TableTalk[]>([])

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

  function clear() {
    current.value = null
    log.value = []
  }

  return {
    current,
    log,
    say,
    clear,
  }
}
