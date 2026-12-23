import { defineStore } from 'pinia'
import { arcSteps } from '~/data/quests'

/** Nombre maximal de quêtes secondaires suivies. */
export const MAX_FOLLOWED = 3

/**
 * État sauvegardé des quêtes. Il ne lit aucun autre store : l'évaluation est
 * dans `composables/useQuests`.
 */
export const useQuestsStore = defineStore('quests', () => {
  /** Une étape validée le reste (évolution, troc, niveau perdu). */
  const done = ref<Record<string, true>>({})
  const claimed = ref<Record<string, true>>({})
  const followed = ref<string[]>([])
  /** Dernière quête consultée dans le panneau. */
  const selected = ref('main')
  /** La sauvegarde existante a été relue une première fois (sans récompense). */
  const initialised = ref(false)
  /** Les petites boîtes des quêtes déjà réclamées ont été distribuées. */
  const smallBoxes = ref(false)
  const tab = ref<'quests' | 'achievements'>('quests')
  const activeTitle = ref<string | null>(null)
  /** Arc d'Ondéjeune : camp choisi et jour du choix. */
  const arcSide = ref<'caillou' | 'ondejeune' | null>(null)
  const arcChoiceDay = ref<string | null>(null)

  /** Enregistre les étapes remplies et renvoie les nouvelles. */
  function record(ids: readonly string[]): string[] {
    const fresh = ids.filter(id => !done.value[id])
    if (!fresh.length)
      return fresh
    done.value = {
      ...done.value,
      ...Object.fromEntries(fresh.map(id => [id, true as const])),
    }
    followed.value = followed.value.filter(id => !done.value[id])
    return fresh
  }

  function markClaimed(ids: readonly string[]) {
    claimed.value = {
      ...claimed.value,
      ...Object.fromEntries(ids.map(id => [id, true as const])),
    }
  }

  function toggleFollow(id: string) {
    if (followed.value.includes(id))
      followed.value = followed.value.filter(f => f !== id)
    else
      followed.value = [...followed.value, id].slice(-MAX_FOLLOWED)
  }

  /** Geste fait à l'instant, sans trace ailleurs (arc d'Ondéjeune). */
  function note(action: 'rest' | 'couch' | 'breed' | 'dojo' | 'buy') {
    // La quête demande le geste, pas qu'il aille au bout : réveiller tôt compte aussi.
    if (action === 'rest')
      record(['discover:rest', arcSteps[0]])
    else if (action === 'couch')
      record(['discover:couch'])
    else if (action !== 'buy')
      record([action])
    else if (done.value[arcSteps[0]])
      record([arcSteps[1]])
  }

  function chooseArcSide(side: 'caillou' | 'ondejeune', today: string) {
    if (!done.value[arcSteps[1]] || arcSide.value)
      return
    arcSide.value = side
    arcChoiceDay.value = today
    record([arcSteps[2]])
  }

  function reset() {
    done.value = {}
    claimed.value = {}
    followed.value = []
    selected.value = 'main'
    initialised.value = false
    smallBoxes.value = false
    tab.value = 'quests'
    activeTitle.value = null
    arcSide.value = null
    arcChoiceDay.value = null
  }

  return {
    done,
    claimed,
    followed,
    selected,
    initialised,
    smallBoxes,
    tab,
    activeTitle,
    arcSide,
    arcChoiceDay,
    record,
    markClaimed,
    toggleFollow,
    note,
    chooseArcSide,
    reset,
  }
}, {
  persist: true,
})
