import type { DailyQuest, DailySignal, DailyState } from '~/utils/dailyQuests'
import { defineStore } from 'pinia'
import { arcSteps } from '~/data/quests'
import { advanceDaily } from '~/utils/dailyQuests'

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
  /** L'épilogue d'après le boss a été montré. */
  const epilogueSeen = ref(false)
  const tab = ref<'quests' | 'achievements'>('quests')
  /** Arc d'Ondéjeune : camp choisi et jour du choix. */
  const arcSide = ref<'caillou' | 'ondejeune' | null>(null)
  const arcChoiceDay = ref<string | null>(null)

  /** Quêtes du jour (tirage et récompenses : `composables/useQuests`). */
  const daily = ref<DailyState | null>(null)

  function setDaily(day: string, quests: DailyQuest[]) {
    daily.value = {
      day,
      quests,
      rerolled: false,
      bonusClaimed: false,
    }
  }

  function rerollDaily(index: number, quest: DailyQuest) {
    if (!daily.value || daily.value.rerolled)
      return
    daily.value = {
      ...daily.value,
      rerolled: true,
      quests: daily.value.quests.map((q, i) => i === index
        ? quest
        : q),
    }
  }

  /** Un geste du joueur : fait avancer les quêtes du jour qu'il concerne. */
  function trackDaily(signal: DailySignal) {
    if (!daily.value)
      return
    const quests = advanceDaily(daily.value.quests, signal)
    if (quests)
      daily.value = { ...daily.value, quests }
  }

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
    // Les quêtes du jour se cochent dans leur tirage : rien ne s'accumule d'un jour à l'autre.
    const today = ids.filter(id => id.startsWith('daily:'))
    if (today.length && daily.value) {
      daily.value = {
        ...daily.value,
        bonusClaimed: daily.value.bonusClaimed || today.includes('daily:all'),
        quests: daily.value.quests.map((q, i) => today.includes(`daily:${i}`)
          ? { ...q, claimed: true }
          : q),
      }
    }
    claimed.value = {
      ...claimed.value,
      ...Object.fromEntries(ids.filter(id => !id.startsWith('daily:')).map(id => [id, true as const])),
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
    epilogueSeen.value = false
    tab.value = 'quests'
    arcSide.value = null
    arcChoiceDay.value = null
    daily.value = null
  }

  return {
    done,
    claimed,
    followed,
    selected,
    initialised,
    smallBoxes,
    epilogueSeen,
    tab,
    arcSide,
    arcChoiceDay,
    daily,
    setDaily,
    rerollDaily,
    trackDaily,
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
