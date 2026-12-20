import type { ResistancePerk } from '~/data/resistance'
import { defineStore } from 'pinia'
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
import { useLootBoxStore } from '~/stores/lootBox'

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
  /** Paliers dont les Master Shlagéballs ont déjà été remises. */
  const masterBallsGiven = ref<number[]>([])

  /** Nombre de Shlagémons possédés au niveau et à la rareté maximaux de l'anomalie. */
  const maxedCount = computed(() => dex.shlagemons.filter(m => m.lvl >= 200 && m.rarity >= 200).length)
  const reached = computed(() => resistanceMilestones.filter(m => maxedCount.value >= m.count))
  const next = computed(() => resistanceMilestones.find(m => maxedCount.value < m.count) ?? null)
  /** Rang de 0 à 6 (voir `RESISTANCE_RANKS`). */
  const rank = computed(() => RESISTANCE_RANKS.filter(n => reached.value.length >= n).length - 1)

  function perks<K extends ResistancePerk['kind']>(kind: K) {
    return reached.value.map(m => m.perk).filter((p): p is Extract<ResistancePerk, { kind: K }> => p.kind === kind)
  }

  /** Bonus de Schlags purs gagnés au combat, en %. */
  const shlagpurPct = computed(() => perks('shlagpur').reduce((s, p) => s + p.pct, 0))
  /** Remise sur le Master Shlagéball au magasin du laboratoire, en %. */
  const masterDiscountPct = computed(() => perks('masterDiscount').reduce((s, p) => s + p.pct, 0))
  /** Le Croa de l'espace se débloque au premier Shlagémon 200/200 (dialogue 'spaceCroa'). */
  const croaUnlocked = computed(() => maxedCount.value > 0 || inventoryHas(spaceCroa.id))
  /** Nombre de paliers « ultra shiny » atteints (chaque palier rend l'apparition plus fréquente). */
  const ultraSteps = computed(() => perks('ultra').length)
  const beltCap = computed(() => Math.min(BELT_MAX_LEVEL, BELT_BASE_CAP + perks('beltCap').length))

  const masterPrice = computed(() => Math.max(1, Math.round(LAB_MASTER_PRICE * (1 - masterDiscountPct.value / 100))))

  /** Points de chance Master de la ceinture, qu'elle soit portée ou non. */
  const beltPoints = computed(() => beltLevel.value * BELT_POINTS_PER_LEVEL)
  /** Possédée : achetée, ou encore dans le sac / sur un Shlagémon d'une ancienne sauvegarde. */
  const beltOwned = computed(() => beltBought.value || inventoryHas(captureBelt.id))
  /** Points effectivement appliqués : plus besoin de la porter, elle agit dès qu'on la possède. */
  const activeBeltBonus = computed(() => beltOwned.value ? beltPoints.value : 0)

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
    if (beltOwned.value || game.shlagpur < price)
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
    masterBallsGiven.value = []
  }

  return {
    beltLevel,
    beltBought,
    beltOwned,
    nextBeltPoints,
    buyBelt,
    releaseBelt,
    masterBallsGiven,
    maxedCount,
    reached,
    next,
    rank,
    shlagpurPct,
    masterDiscountPct,
    croaUnlocked,
    ultraSteps,
    beltCap,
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
