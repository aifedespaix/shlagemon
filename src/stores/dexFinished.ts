import type { DexShlagemon } from '~/type/shlagemon'
import type { FinishRules } from '~/utils/finishRules'
import { defineStore } from 'pinia'
import { ANOMALY_MAX_LEVEL, ANOMALY_MAX_RARITY, BASE_MAX_LEVEL, BASE_MAX_RARITY } from '~/constants/progression'
import { DEFAULT_FINISH_RULES, meetsFinishRules } from '~/utils/finishRules'

/**
 * « Terminés » du Shlagédex : un Shlagémon terminé est mis de côté (dossier
 * « Terminés », comme une boîte d'archives) sans quitter la possession ni l'équipe.
 * Les règles de rangement ne rangent jamais seules : elles proposent.
 */
export const useDexFinishedStore = defineStore('dexFinished', () => {
  const dex = useShlagedexStore()
  const anomaly = useAnomalyStore()
  const lineage = useLineageStore()
  const { isVisible, open, close } = createModalStore()

  const rules = ref<FinishRules>({ ...DEFAULT_FINISH_RULES })
  /** « Plus tard » sur le bandeau : jusqu'au prochain rechargement. */
  const snoozed = ref(false)

  const limits = computed(() => ({
    maxLevel: BASE_MAX_LEVEL,
    maxRarity: BASE_MAX_RARITY,
    anomalyMaxLevel: ANOMALY_MAX_LEVEL,
    anomalyMaxRarity: ANOMALY_MAX_RARITY,
    anomaly: anomaly.active,
    isLineageComplete: (mon: DexShlagemon) => lineage.statusOf(mon.base.id).complete,
  }))
  const finished = computed(() => dex.shlagemons.filter(m => m.finished))
  /** En cours qui remplissent les règles : à proposer. */
  const suggestions = computed(() => dex.shlagemons.filter(m => !m.finished && meetsFinishRules(m, rules.value, limits.value)))
  /** Terminés sur proposition dont les objectifs ont changé (ex. anomalie) : à remettre. */
  const stale = computed(() => dex.shlagemons.filter(m => m.finished && m.finishedByRule && !meetsFinishRules(m, rules.value, limits.value)))

  const favorites = computed(() => dex.shlagemons.filter(m => m.favorite))

  function set(mons: readonly DexShlagemon[], value: boolean, byRule = false) {
    for (const mon of mons) {
      if (value) {
        if (mon.favorite)
          continue
        mon.finished = true
        if (byRule)
          mon.finishedByRule = true
        else
          delete mon.finishedByRule
      }
      else {
        delete mon.finished
        delete mon.finishedByRule
      }
    }
  }

  /** Les Shlagémons possédés de la même lignée (lui compris). */
  function lineageMons(mon: DexShlagemon): DexShlagemon[] {
    const ids = new Set(lineage.statusOf(mon.base.id).members.map(b => b.id))
    ids.add(mon.base.id)
    return dex.shlagemons.filter(m => ids.has(m.base.id))
  }

  function toggle(mon: DexShlagemon) {
    set([mon], !mon.finished)
  }

  /** Un favori ne peut pas être Terminé : le passer en favori le remet en cours. */
  function toggleFavorite(mon: DexShlagemon) {
    if (mon.favorite) {
      delete mon.favorite
      return
    }
    mon.favorite = true
    delete mon.finished
    delete mon.finishedByRule
  }

  function toggleLineage(mon: DexShlagemon) {
    set(lineageMons(mon), !mon.finished)
  }

  function acceptSuggestions(mons: readonly DexShlagemon[]) {
    set(mons, true, true)
  }

  function reopen(mons: readonly DexShlagemon[]) {
    set(mons, false)
  }

  function reset() {
    rules.value = { ...DEFAULT_FINISH_RULES }
    snoozed.value = false
  }

  return {
    rules,
    snoozed,
    limits,
    finished,
    favorites,
    suggestions,
    stale,
    isVisible,
    open,
    close,
    lineageMons,
    toggle,
    toggleFavorite,
    toggleLineage,
    acceptSuggestions,
    reopen,
    reset,
  }
}, {
  persist: {
    pick: ['rules'],
    // Ancienne règle « dernière forme » : remplacée par « lignée terminée ».
    afterHydrate: (ctx: any) => {
      const r = ctx.store.rules as Record<string, boolean>
      if ('finalForm' in r) {
        r.lineageComplete = r.finalForm
        delete r.finalForm
      }
      r.lineageComplete ??= true
    },
  },
})
