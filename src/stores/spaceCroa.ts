import type { Ball, DexShlagemon } from '~/type'
import { defineStore } from 'pinia'
import { DEFAULT_FINISH_THRESHOLD } from '~/constants/progression'
import { balls } from '~/data/items/shlageball'
import { spaceCroa } from '~/data/items/wearables/spaceCroa'
import { getTotalCaptureChance, isBallTooWeak } from '~/utils/capture'
import { hasShiny } from '~/utils/shiny'

/**
 * Réglages du Croa de l'espace (capture automatique) et choix de la balle à
 * lancer. L'objet agit quand il est porté par le Shlagémon actif, que le palier
 * de Résistance l'a débloqué et que l'ennemi passe tous les filtres.
 */
export const useSpaceCroaStore = defineStore('spaceCroa', () => {
  const dex = useShlagedexStore()
  const inventory = useInventoryStore()
  const resistance = useResistanceStore()

  /** Interrupteur général. */
  const enabled = ref(true)
  /** Seulement les shiny. */
  const shinyOnly = ref(false)
  /** Rareté minimale de l'ennemi (1 = tout). */
  const minRarity = ref(1)
  /** Ignore les shiny (et ultra shiny) dont j'ai déjà la version brillante. */
  const skipOwnedShiny = ref(false)
  /** Seulement ceux qui améliorent la collection : espèce absente, ou rareté plus haute que la mienne. */
  const upgradeOnly = ref(false)

  /** Seuil de finition activé : au-delà d'une rareté, il capture tout doublon pour boucler la rareté max. */
  const finishEnabled = ref(true)
  /** Rareté (de l'espèce que je possède) à partir de laquelle commence la finition. */
  const finishThreshold = ref(DEFAULT_FINISH_THRESHOLD)

  const anomaly = useAnomalyStore()

  /** Captures restantes au plus (+1 de rareté minimum chacune) et niveaux perdus au plus pour finir à partir de `rarity`. */
  function finishCost(rarity: number) {
    const captures = Math.max(0, anomaly.maxRarity - rarity)
    return {
      captures,
      levelLoss: Math.floor(captures * anomaly.levelLossPerRarity),
    }
  }

  /** Espèce que je possède, déjà dans la zone de finition (seuil atteint, rareté max pas encore). */
  function isFinishing(mine: DexShlagemon | undefined): boolean {
    return !!mine && finishEnabled.value
      && mine.rarity >= finishThreshold.value && mine.rarity < anomaly.maxRarity
  }

  /** Combien d'espèces possédées sont en finition en ce moment. */
  const finishingCount = computed(() => dex.shlagemons.filter(m => isFinishing(m)).length)

  /** L'ennemi passe-t-il les filtres ? */
  function accepts(enemy: DexShlagemon): boolean {
    const mine = dex.shlagemons.find(m => m.base.id === enemy.base.id)
    // Un ultra shiny est toujours retenu (même avec « seulement les shiny »), sauf si je l'ai déjà et que je le demande.
    if (enemy.isUltra)
      return !(skipOwnedShiny.value && mine?.ultraUnlocked)
    if (skipOwnedShiny.value && enemy.isShiny && hasShiny(mine))
      return false
    if (shinyOnly.value && !enemy.isShiny)
      return false
    // Finition : tout doublon d'une espèce proche de la rareté max est pris, sans rareté minimale ni « améliore ma collection ».
    if (isFinishing(mine))
      return true
    // « Améliore ma collection » : un shiny qui me manque est un gain, quelle que soit sa rareté.
    const missingShiny = !!mine && enemy.isShiny && !hasShiny(mine)
    if (upgradeOnly.value && missingShiny)
      return true
    if (enemy.rarity < minRarity.value)
      return false
    if (upgradeOnly.value && mine && enemy.rarity <= mine.rarity)
      return false
    return true
  }

  /** Le Croa doit-il prendre ce combat en charge ? */
  function matches(enemy: DexShlagemon): boolean {
    return enabled.value && resistance.croaUnlocked && accepts(enemy)
  }

  /** Migration : l'ancien Croa porté par un Shlagémon retourne au sac (le déblocage est conservé). */
  function releaseHolders() {
    for (const mon of dex.shlagemons) {
      if (mon.heldItemId === spaceCroa.id) {
        mon.heldItemId = null
        if (!inventory.items[spaceCroa.id])
          inventory.add(spaceCroa.id)
      }
    }
  }

  /**
   * Balle à lancer : la Master au-dessus du niveau 150 (seule valable), sinon la
   * meilleure balle ordinaire en stock qui n'est pas trop faible. La Master
   * n'est jamais gaspillée sous le niveau 151.
   */
  function pickBall(enemy: DexShlagemon): Ball | null {
    const stock = (b: Ball) => (inventory.items[b.id] ?? 0) > 0
    const usable = balls.filter(b => stock(b) && !isBallTooWeak(b, enemy.lvl))
    if (enemy.lvl > 150)
      return usable.find(b => b.id === 'master-shlag') ?? null
    const ordinary = usable.filter(b => b.id !== 'master-shlag')
    return ordinary.sort((a, b) => getTotalCaptureChance(enemy, b) - getTotalCaptureChance(enemy, a))[0] ?? null
  }

  /** Niveau de référence : plafond de la zone sauvage actuelle, sinon niveau du Shlagémon actif. */
  const refLevel = computed(() => {
    const zone = useZoneStore().current
    if (zone.type === 'sauvage' && zone.maxLevel > 0)
      return zone.maxLevel
    return dex.activeShlagemon?.lvl ?? 1
  })

  /** Balles qui conviennent à ce niveau (la Master seule au-delà de 150). */
  const adaptedBalls = computed<Ball[]>(() => {
    const lvl = refLevel.value
    if (lvl > 150)
      return balls.filter(b => b.id === 'master-shlag')
    return balls.filter(b => b.id !== 'master-shlag' && !isBallTooWeak(b, lvl))
  })

  /** Plus aucune balle utilisable au niveau de référence : le Croa ne pourra rien lancer. */
  const outOfBalls = computed(() =>
    !adaptedBalls.value.some(b => (inventory.items[b.id] ?? 0) > 0),
  )

  /** Alerte à afficher : Croa débloqué, allumé et à sec. */
  const needsBalls = computed(() => resistance.croaUnlocked && enabled.value && outOfBalls.value)

  function reset() {
    enabled.value = true
    shinyOnly.value = false
    skipOwnedShiny.value = false
    minRarity.value = 1
    upgradeOnly.value = false
    finishEnabled.value = true
    finishThreshold.value = DEFAULT_FINISH_THRESHOLD
  }

  return {
    enabled,
    shinyOnly,
    skipOwnedShiny,
    minRarity,
    upgradeOnly,
    finishEnabled,
    finishThreshold,
    finishCost,
    isFinishing,
    finishingCount,
    accepts,
    matches,
    releaseHolders,
    pickBall,
    refLevel,
    adaptedBalls,
    outOfBalls,
    needsBalls,
    reset,
  }
}, {
  persist: true,
})
