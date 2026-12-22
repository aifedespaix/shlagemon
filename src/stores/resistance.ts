import type { BeltSpecId } from '~/data/beltSpecs'
import type { ResistancePerk } from '~/data/resistance'
import { defineStore } from 'pinia'
import { ANOMALY_MAX_RARITY } from '~/constants/progression'
import { BELT_RESPEC_COST, beltSpecRank, beltSpecValue, MASTER_PITY_THROWS, tenacityPoints } from '~/data/beltSpecs'
import { captureBelt } from '~/data/items/wearables/captureBelt'
import { spaceCroa } from '~/data/items/wearables/spaceCroa'
import {
  BELT_BASE_CAP,
  BELT_MAX_LEVEL,
  BELT_POINTS_PER_LEVEL,
  LAB_MASTER_PRICE,
  RESISTANCE_RANKS,
  resistanceMilestones,
} from '~/data/resistance'
import { allShlagemons } from '~/data/shlagemons'
import { useLootBoxStore } from '~/stores/lootBox'
import { spaceMastery } from '~/utils/anomalyReward'

/**
 * Résistance Shlag : la progression du late game, indexée sur le nombre de
 * Shlagémons niveau 200 / rareté 200 (un palier tous les dix). Elle porte aussi
 * la ceinture de capture (niveau) et les réglages des objets qui en découlent.
 */
export const useResistanceStore = defineStore('resistance', () => {
  const dex = useShlagedexStore()
  const game = useGameStore()
  const anomaly = useAnomalyStore()

  /** Niveau de la ceinture de capture (1 à 10). */
  const beltLevel = ref(1)
  /** Ceinture achetée : objet global, sans porteur (les anciennes sauvegardes sont migrées). */
  const beltBought = ref(false)
  /** Branche de spécialisation choisie (débloquée au niveau 5). */
  const beltSpec = ref<BeltSpecId | null>(null)
  /** Ténacité : ennemi visé par les derniers lancers de Master et nombre d'échecs. */
  const tenacityTarget = ref<string | null>(null)
  const tenacityFails = ref(0)
  /** Paliers dont les Master Shlagéballs ont déjà été remises. */
  const masterBallsGiven = ref<number[]>([])

  /** Nombre de Shlagémons possédés au niveau et à la rareté maximaux de l'anomalie. */
  const maxedCount = computed(() => dex.shlagemons.filter(m => m.lvl >= 200 && m.rarity >= 200).length)
  /** Maîtrise de l'espace : multiplicateur des Schlags purs gagnés en anomalie (collection + maxés). */
  const masteryFactor = computed(() => spaceMastery(dex.shlagemons.length, allShlagemons.length, maxedCount.value))
  const reached = computed(() => resistanceMilestones.filter(m => maxedCount.value >= m.count))
  const next = computed(() => resistanceMilestones.find(m => maxedCount.value < m.count) ?? null)
  /** Rang de 0 à 6 (voir `RESISTANCE_RANKS`). */
  const rank = computed(() => RESISTANCE_RANKS.filter(n => reached.value.length >= n).length - 1)

  function perks<K extends ResistancePerk['kind']>(kind: K) {
    return reached.value.map(m => m.perk).filter((p): p is Extract<ResistancePerk, { kind: K }> => p.kind === kind)
  }

  /** Points de chance Master de la ceinture, qu'elle soit portée ou non. */
  const beltPoints = computed(() => beltLevel.value * BELT_POINTS_PER_LEVEL)
  /** Possédée : achetée, ou encore dans le sac / sur un Shlagémon d'une ancienne sauvegarde. */
  const beltOwned = computed(() => beltBought.value || inventoryHas(captureBelt.id))
  /** Points effectivement appliqués : plus besoin de la porter, elle agit dès qu'on la possède. */
  const activeBeltBonus = computed(() => beltOwned.value ? beltPoints.value : 0)

  /** Rang de spécialisation (0 : verrouillée, 1 : niveau 5, 2 : niveau 10). */
  const specRank = computed(() => beltOwned.value
    ? beltSpecRank(beltLevel.value)
    : 0)
  /** Branche réellement active (il faut posséder la ceinture et avoir le rang 1). */
  const activeSpec = computed<BeltSpecId | null>(() => specRank.value > 0
    ? beltSpec.value
    : null)
  const specValue = computed(() => beltSpecValue(activeSpec.value, specRank.value))
  /** Multiplicateur de la chance d'ultra shiny (Chasseur). */
  const ultraFactor = computed(() => activeSpec.value === 'hunter'
    ? specValue.value
    : 1)
  /** Chance (%) de récupérer une Master ratée (Économe). */
  const refundPct = computed(() => activeSpec.value === 'thrifty'
    ? specValue.value
    : 0)

  /** Bonus de Schlags purs gagnés au combat, en %. */
  const shlagpurPct = computed(() => perks('shlagpur').reduce((s, p) => s + p.pct, 0))
  /** Remise sur le Master Shlagéball au magasin du laboratoire, en %. */
  const masterDiscountPct = computed(() =>
    perks('masterDiscount').reduce((s, p) => s + p.pct, 0) + (activeSpec.value === 'tracker'
      ? specValue.value
      : 0))
  /**
   * Croa de l'espace : premier Shlagémon à 200 de rareté, quel que soit son niveau
   * (dialogue 'spaceCroa'). La ceinture vient après : premier Shlagémon 200/200.
   */
  const hasMaxRarity = computed(() => dex.shlagemons.some(m => m.rarity >= ANOMALY_MAX_RARITY))
  /** Déblocages acquis pour de bon (un troc ou le Canapé de Caillou ne les reprennent pas). */
  const croaEarned = ref(false)
  const beltEarned = ref(false)
  const croaUnlocked = computed(() => croaEarned.value || hasMaxRarity.value || inventoryHas(spaceCroa.id))
  /** Ceinture en vente au laboratoire (ou déjà possédée). */
  const beltUnlocked = computed(() => beltEarned.value || maxedCount.value > 0 || beltOwned.value)
  watch(hasMaxRarity, (value) => {
    if (value)
      croaEarned.value = true
  }, { immediate: true })
  watch(maxedCount, (count) => {
    if (count > 0)
      beltEarned.value = true
  }, { immediate: true })
  /** Nombre de paliers « ultra shiny » atteints (chaque palier rend l'apparition plus fréquente). */
  const ultraSteps = computed(() => perks('ultra').length)
  const beltCap = computed(() => Math.min(BELT_MAX_LEVEL, BELT_BASE_CAP + perks('beltCap').length))
  /** Prochain palier qui relève le plafond de la ceinture (nombre de maxés requis), ou `null`. */
  const nextCapAt = computed(() => resistanceMilestones.find(m => m.perk.kind === 'beltCap' && maxedCount.value < m.count)?.count ?? null)

  const masterPrice = computed(() => Math.max(1, Math.round(LAB_MASTER_PRICE * (1 - masterDiscountPct.value / 100))))

  /** Points de ténacité courants contre l'ennemi donné (0 si c'en est un autre). */
  function tenacityFor(enemyId: string | null | undefined): number {
    if (!beltOwned.value || !enemyId || tenacityTarget.value !== enemyId)
      return 0
    return tenacityPoints(tenacityFails.value)
  }

  /** Vrai quand le prochain lancer de Master sur cet ennemi est assuré. */
  function masterGuaranteed(enemyId: string | null | undefined): boolean {
    return !!enemyId && tenacityTarget.value === enemyId && tenacityFails.value >= MASTER_PITY_THROWS - 1
  }

  /** Enregistre un lancer de Master raté sur cet ennemi. */
  function recordMasterFail(enemyId: string) {
    if (tenacityTarget.value !== enemyId) {
      tenacityTarget.value = enemyId
      tenacityFails.value = 0
    }
    tenacityFails.value++
  }

  /** Oublie la ténacité (ennemi capturé ou parti). */
  function resetTenacity() {
    tenacityTarget.value = null
    tenacityFails.value = 0
  }

  /** Coût du changement de branche : gratuit au premier choix. */
  const specChangeCost = computed(() => beltSpec.value === null
    ? 0
    : BELT_RESPEC_COST)

  /** Choisit ou change la branche (Schlags purs au changement). */
  function chooseSpec(id: BeltSpecId): boolean {
    if (specRank.value < 1 || beltSpec.value === id)
      return false
    const cost = specChangeCost.value
    if (game.shlagpur < cost)
      return false
    game.shlagpur -= cost
    beltSpec.value = id
    return true
  }

  /** Coût en Schlags purs du prochain niveau de ceinture, ou `null` au maximum atteignable. */
  const beltUpgradeCost = computed(() => beltLevel.value >= beltCap.value
    ? null
    : Math.round(120 * 1.55 ** (beltLevel.value - 1)))

  /** Points de chance du prochain niveau de ceinture, ou `null` au maximum atteignable. */
  const nextBeltPoints = computed(() => beltUpgradeCost.value === null
    ? null
    : (beltLevel.value + 1) * BELT_POINTS_PER_LEVEL)

  /** Achète la ceinture (Schlags purs) : elle est globale, sans porteur. */
  function buyBelt(): boolean {
    const price = captureBelt.price ?? 0
    if (!beltUnlocked.value || beltOwned.value || game.shlagpur < price)
      return false
    game.shlagpur -= price
    beltBought.value = true
    return true
  }

  /** Migration : l'ancienne ceinture portée ou en sac devient globale (niveau et déblocage conservés). */
  function releaseBelt() {
    if (!beltOwned.value)
      return
    beltBought.value = true
    const inv = useInventoryStore()
    for (const mon of dex.shlagemons) {
      if (mon.heldItemId === captureBelt.id)
        mon.heldItemId = null
    }
    if (inv.items[captureBelt.id])
      inv.remove(captureBelt.id, inv.items[captureBelt.id])
  }

  function upgradeBelt(): boolean {
    const cost = beltUpgradeCost.value
    if (cost === null || game.shlagpur < cost)
      return false
    game.shlagpur -= cost
    beltLevel.value++
    return true
  }

  /**
   * Donne la boîte de chaque palier atteint (une seule fois, clé par palier).
   * @returns Les paliers qui viennent d'être validés.
   */
  function inventoryHas(id: string) {
    return !!useInventoryStore().items[id] || dex.shlagemons.some(m => m.heldItemId === id)
  }

  function claimMilestones() {
    const given = []
    for (const m of reached.value) {
      const id = useLootBoxStore().grant(m.box, 'event', `resistance:${m.count}`)
      if (id)
        given.push(m)
      // Master Shlagéballs offertes une seule fois par palier.
      if (m.perk.kind === 'masterBalls' && !masterBallsGiven.value.includes(m.count)) {
        masterBallsGiven.value.push(m.count)
        useInventoryStore().add('master-shlag', m.perk.qty, { toast: true })
      }
    }
    return given
  }

  watch(maxedCount, () => {
    if (anomaly.active)
      claimMilestones()
  })

  function reset() {
    beltLevel.value = 1
    beltBought.value = false
    croaEarned.value = false
    beltEarned.value = false
    beltSpec.value = null
    resetTenacity()
    masterBallsGiven.value = []
  }

  return {
    beltLevel,
    beltBought,
    beltOwned,
    beltUnlocked,
    croaEarned,
    beltEarned,
    beltSpec,
    specRank,
    activeSpec,
    specValue,
    ultraFactor,
    refundPct,
    specChangeCost,
    chooseSpec,
    tenacityFails,
    tenacityTarget,
    tenacityFor,
    masterGuaranteed,
    recordMasterFail,
    resetTenacity,
    nextBeltPoints,
    buyBelt,
    releaseBelt,
    masterBallsGiven,
    maxedCount,
    reached,
    next,
    rank,
    shlagpurPct,
    masteryFactor,
    masterDiscountPct,
    croaUnlocked,
    ultraSteps,
    beltCap,
    nextCapAt,
    masterPrice,
    beltPoints,
    activeBeltBonus,
    beltUpgradeCost,
    upgradeBelt,
    claimMilestones,
    reset,
  }
}, {
  persist: true,
})
