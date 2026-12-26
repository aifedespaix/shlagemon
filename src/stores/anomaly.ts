import { defineStore } from 'pinia'
import {
  ANOMALY_MAX_LEVEL,
  ANOMALY_MAX_RARITY,
  BASE_MAX_LEVEL,
  BASE_MAX_RARITY,
  RARITY_LEVEL_LOSS_ANOMALY,
  RARITY_LEVEL_LOSS_BASE,
} from '~/constants/progression'

/**
 * L'anomalie : après la capture du dernier Shlagémon, la maladie de l'espace
 * frappe. Les plafonds de niveau et de rareté passent à 200, les sauvages
 * peuvent être de niveau 1 à 200 et de rareté 100 à 200. Elle reste active
 * pour toujours (défis de complétion).
 */
export const useAnomalyStore = defineStore('anomaly', () => {
  const active = ref(false)
  /** Le boss final (Merdant et tout le Shlagédex chromatique) a été vaincu. */
  const bossDefeated = ref(false)
  /**
   * Le combat final s'est montré : tout le Shlagédex est monté à 200 / 200.
   * Acquis pour de bon, même si un niveau redescend ensuite.
   */
  const finalRevealed = ref(false)
  /** Avant cela, rien dans le jeu ne doit laisser deviner qu'il existe. */
  const finalAvailable = computed(() => finalRevealed.value || bossDefeated.value)

  const maxLevel = computed(() => active.value ? ANOMALY_MAX_LEVEL : BASE_MAX_LEVEL)
  const maxRarity = computed(() => active.value ? ANOMALY_MAX_RARITY : BASE_MAX_RARITY)
  const levelLossPerRarity = computed(() => active.value ? RARITY_LEVEL_LOSS_ANOMALY : RARITY_LEVEL_LOSS_BASE)

  /** La cinématique est revue depuis l'aide (jamais sauvegardé) : le combat de zone attend. */
  const replaying = ref(false)
  /** La cinématique finale a été vue jusqu'au bout (ou passée). */
  const finaleSeen = ref(false)
  /** Elle est à l'écran (jamais sauvegardé) : le labo se tait. */
  const finaleShowing = ref(false)

  function activate() {
    active.value = true
  }

  function revealFinal() {
    finalRevealed.value = true
  }

  function markBossDefeated() {
    bossDefeated.value = true
  }

  function reset() {
    active.value = false
    bossDefeated.value = false
    finalRevealed.value = false
    finaleSeen.value = false
  }

  return {
    active,
    replaying,
    finaleSeen,
    finaleShowing,
    bossDefeated,
    finalRevealed,
    finalAvailable,
    revealFinal,
    maxLevel,
    maxRarity,
    levelLossPerRarity,
    activate,
    markBossDefeated,
    reset,
  }
}, {
  persist: {
    omit: ['replaying', 'finaleShowing'],
  },
})
