import type { Stoppable } from '@vueuse/core'
import type { PersistedStateOptions } from 'pinia-plugin-persistedstate'
import type { I18nKey } from '~/type'
import type { ActiveEffect } from '~/type/effect'
import type { Item, WearableItem } from '~/type/item'
import type { BaseShlagemon, CaptureOrigin, DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'
import { allItems } from '~/data/items'
import { allShlagemons } from '~/data/shlagemons'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { useWildLevelStore } from '~/stores/wildLevel'
import { duplicateLevelChange } from '~/utils/captureInterest'
import {
  applyCurrentStats,
  applyStats,
  createDexShlagemon,
  xpForLevel,
  xpRewardForLevel,
} from '~/utils/dexFactory'
import { EXHAUSTED_DAMAGE_DIVISOR, isExhausted } from '~/utils/fatigue'
import { assignLegacyGenes, mergeGenes } from '~/utils/genes'
import { implantStatPercent, mergeImplants } from '~/utils/implants'
import { itemPerk } from '~/utils/itemPerks'
import { levelUpHeal } from '~/utils/levelUpHeal'
import { mergeRecords } from '~/utils/monRecord'
import { openShlagemonAction } from '~/utils/notificationActions'
import { shlagedexSerializer } from '~/utils/shlagedex-serialize'
import { recordDefeatedSpecies, speciesBonusMultiplier } from '~/utils/speciesBonus'
import { teamMalusPercent } from '~/utils/teamMalus'
import { generateUuid } from '~/utils/uuid'
import { xpPenaltyFactor } from '~/utils/xpPenalty'

export const useShlagedexStore = defineStore('shlagedex', () => {
  const shlagemons = ref<DexShlagemon[]>([])
  const activeShlagemon = ref<DexShlagemon | null>(null)
  const highestLevel = ref(0)
  const effects = ref<ActiveEffect[]>([])
  /**
   * Instant où les potions ont été mises en pause (arène) ; `null` = actives.
   * Persisté : un rechargement en pleine arène reprend les potions à la reconnexion.
   */
  const suspendedAt = ref<number | null>(null)
  const effectsSuspended = computed(() => suspendedAt.value !== null)
  const audio = useAudioStore()
  const disease = useDiseaseStore()
  const equipment = useEquipmentStore()
  const laboratory = useLaboratoryStore()
  const anomaly = useAnomalyStore()
  const baseMap = Object.fromEntries(allShlagemons.map(b => [b.id, b]))
  const newCount = computed(() => shlagemons.value.filter(m => m.isNew).length)
  cleanupEffects()
  watchEffect(cleanupEffects)
  // Vérifie chaque seconde si les effets ont expiré pour retirer icône et bonus
  useIntervalFn(cleanupEffects, 1000)

  function rarityToastMessage(name: I18nKey, rarityGain: number, levelLoss: number, levelGain = 0) {
    if (levelLoss <= 0 && levelGain > 0) {
      return i18n.global.t('stores.shlagedex.rarityAndLevelGained', {
        name: i18n.global.t(name),
        rarityGain,
        levelGain,
        point: i18n.global.t('stores.shlagedex.point', rarityGain),
        level: i18n.global.t('stores.shlagedex.level', levelGain),
      })
    }
    if (levelLoss <= 0) {
      return i18n.global.t('stores.shlagedex.rarityGained', {
        name: i18n.global.t(name),
        rarityGain,
        point: i18n.global.t('stores.shlagedex.point', rarityGain),
      })
    }
    const point = i18n.global.t('stores.shlagedex.point', rarityGain)
    const level = i18n.global.t('stores.shlagedex.level', levelLoss)
    return i18n.global.t('stores.shlagedex.rarityChanged', {
      name: i18n.global.t(name),
      rarityGain,
      levelLoss,
      point,
      level,
    })
  }

  /** Garde le meilleur tirage d'un doublon et le signale ; `true` s'il y a gagné. */
  function keepBestGenes(mon: DexShlagemon, incoming: DexShlagemon): boolean {
    const improved = mergeGenes(mon, incoming)
    if (!improved.length)
      return false
    const stats = improved
      .map((stat) => {
        const value = mon.genes![stat]
        return `${i18n.global.t(`stores.shlagedex.gene.${stat}`)} ${value > 0
          ? '+'
          : ''}${value} %`
      })
      .join(', ')
    toast(i18n.global.t('stores.shlagedex.betterGenes', {
      name: i18n.global.t(mon.base.name),
      stats,
    }), {
      category: 'shlagemon',
      level: 1,
      action: openShlagemonAction(mon),
    })
    return true
  }

  const {
    accessibleZones,
  } = useZoneAccess(highestLevel)
  const wildLevel = useWildLevelStore()

  const accessibleShopLevel = computed(() =>
    accessibleZones.value
      .filter(z => z.type === 'village' && Object.values(z.pois).some(p => p.type === 'shop'))
      .reduce((m, z) => Math.max(m, z.minLevel), 0),
  )

  const accessibleBaseIds = computed(() => {
    const ids = new Set<string>()
    for (const z of accessibleZones.value)
      z.shlagemons?.forEach(m => ids.add(m.id))
    if (accessibleShopLevel.value >= 50 && baseMap.pikachiant)
      ids.add('pikachiant')
    return ids
  })

  const capturedBaseIds = computed(() => new Set(shlagemons.value.map(m => m.base.id)))

  const potentialCompletionPercent = computed(() => {
    const total = accessibleBaseIds.value.size
    if (!total)
      return 0
    let captured = 0
    for (const id of accessibleBaseIds.value) {
      if (capturedBaseIds.value.has(id))
        captured += 1
    }
    return (captured / total) * 100
  })

  const completionPercent = computed(() => {
    const total = allShlagemons.length
    const captured = shlagemons.value.length

    return (captured / total) * 100
  })

  const averageLevel = computed(() =>
    shlagemons.value.length
      ? shlagemons.value.reduce((s, m) => s + m.lvl, 0) / shlagemons.value.length
      : 0,
  )
  // Reduced global bonus by a factor of 10 for better balancing
  const baseBonusPercent = computed(
    () => averageLevel.value * 2 * (potentialCompletionPercent.value / 100) / 10,
  )
  /** Malus (%, ≥ 0) quand le principal dépasse trop le reste de l'équipe (voir utils/teamMalus). */
  const teamMalusValue = computed(() => {
    const active = activeShlagemon.value
    if (!active)
      return 0
    return teamMalusPercent(
      active.lvl,
      shlagemons.value.filter(m => m.id !== active.id).map(m => m.lvl),
    )
  })
  /** Bonus global affiché et appliqué ; négatif si l'équipe est déséquilibrée. */
  const bonusPercent = computed(() => baseBonusPercent.value - teamMalusValue.value)
  const bonusMultiplier = computed(() => 1 + bonusPercent.value / 100)

  const xpBonusPercent = computed(() => {
    if (effectsSuspended.value)
      return 0
    const effect = effects.value.find(e => e.type === 'xp')
    return effect?.percent || 0
  })

  function wearableBonus(
    id: string | null | undefined,
    type: WearableItem['effectType'],
  ) {
    if (!id)
      return 0
    const item = allItems.find(i => i.id === id) as WearableItem | undefined
    if (item && item.wearable && item.effectType === type)
      return item.percent
    return itemPerk(id, type)
  }

  const attackBonusPercent = computed(() => {
    if (effectsSuspended.value)
      return 0
    const effect = effects.value.find(e => e.type === 'attack')
    return effect?.percent || 0
  })

  const defenseBonusPercent = computed(() => {
    if (effectsSuspended.value)
      return 0
    const effect = effects.value.find(e => e.type === 'defense')
    return effect?.percent || 0
  })

  const vitalityBonusPercent = computed(() => {
    if (effectsSuspended.value)
      return 0
    const effect = effects.value.find(e => e.type === 'vitality')
    return effect?.percent || 0
  })

  const captureBonusPercent = computed(() => {
    if (effectsSuspended.value)
      return 0
    const effect = effects.value.find(e => e.type === 'capture')
    return effect?.percent || 0
  })

  /** Attaque avec tous les bonus, sans le malus d'épuisement. */
  function restedAttack(mon: DexShlagemon): number {
    const bonus = attackBonusPercent.value
      + wearableBonus(mon.heldItemId, 'attack')
      + implantStatPercent(mon.implants?.attack)
    return Math.round(mon.attack * (1 + bonus / 100) * speciesBonusMultiplier(mon))
  }

  function effectiveAttack(mon: DexShlagemon): number {
    const attack = restedAttack(mon)
    // Épuisé (fatigue au maximum) : il ne tape presque plus, voir utils/fatigue.
    return isExhausted(mon, Date.now())
      ? Math.round(attack / EXHAUSTED_DAMAGE_DIVISOR)
      : attack
  }

  /**
   * Compute the current defense value for a shlagemon.
   *
   * Bonuses from active potions and equipped items are applied and the
   * result is floored to avoid inflating the statistic.
   */
  function effectiveDefense(mon: DexShlagemon): number {
    const bonus = defenseBonusPercent.value
      + wearableBonus(mon.heldItemId, 'defense')
      + implantStatPercent(mon.implants?.defense)
    return Math.floor(mon.defense * (1 + bonus / 100) * speciesBonusMultiplier(mon))
  }

  /**
   * Enregistre l'espèce battue par `mon` (bonus caché), mais seulement si le combat
   * était à niveau : écraser un adversaire de plus de `XP_FREE_GAP` niveaux plus
   * faible ne compte pas, comme pour l'XP.
   */
  function recordDefeat(mon: DexShlagemon, enemy: DexShlagemon) {
    if (xpPenaltyFactor(mon.lvl, enemy.lvl) < 1)
      return
    recordDefeatedSpecies(mon, enemy.base.id)
  }

  function maxHp(mon: DexShlagemon): number {
    const isActive = activeShlagemon.value?.id === mon.id
    let bonus = isActive ? vitalityBonusPercent.value : 0
    bonus += wearableBonus(mon.heldItemId, 'vitality')
    bonus += implantStatPercent(mon.implants?.vitality)
    return Math.round(mon.hp * (1 + bonus / 100) * speciesBonusMultiplier(mon))
  }

  function xpGainForLevel(level: number): number {
    const base = xpRewardForLevel(level)
    return Math.floor(base * (1 + xpBonusPercent.value / 100))
  }

  function updateHighestLevel(mon: DexShlagemon) {
    if (mon.lvl > highestLevel.value)
      highestLevel.value = mon.lvl
  }

  function recomputeHighestLevel() {
    highestLevel.value = shlagemons.value.reduce((max, m) => Math.max(max, m.lvl), 0)
  }

  /**
   * Play the rarity 100 sound effect when a Shlagémon crosses the threshold.
   *
   * @param mon - The concerned Shlagémon.
   * @param previous - Rarity value before the change.
   */
  function maybePlayRaritySfx(mon: DexShlagemon, previous: number) {
    if (previous < 100 && mon.rarity >= 100)
      audio.playSfx('rarity-100')
  }

  function addShlagemon(mon: DexShlagemon) {
    if (mon.isNew === undefined)
      mon.isNew = true
    shlagemons.value.push(mon)
    if (!activeShlagemon.value)
      activeShlagemon.value = mon
    updateHighestLevel(mon)
  }

  function markSeen(mon: DexShlagemon) {
    mon.isNew = false
  }

  function markAllSeen() {
    shlagemons.value.forEach((m) => {
      m.isNew = false
    })
  }

  function setActiveShlagemon(mon: DexShlagemon) {
    if (laboratory.isLegendaryBattleActive && activeShlagemon.value?.id !== mon.id) {
      toast.warn(i18n.global.t('stores.shlagedex.legendarySwitchLocked'))
      return
    }
    if (disease.active || mon.busy)
      return
    const finalBoss = useFinalBossStore()
    if (finalBoss.isFighting && finalBoss.isKnockedOut(mon.id)) {
      toast.warn(i18n.global.t('components.panel.LaboratoryBoss.knockedOut'))
      return
    }
    activeShlagemon.value = mon
    markSeen(mon)
  }

  /**
   * Toggle the busy state of a Shlagémon and switch the active entry when
   * necessary.
   */
  function setBusy(id: string, value: boolean) {
    const mon = shlagemons.value.find(m => m.id === id)
    if (!mon)
      return
    mon.busy = value
    if (value && activeShlagemon.value?.id === id) {
      const start = shlagemons.value.findIndex(m => m.id === id) + 1
      const rotated = shlagemons.value.slice(start).concat(shlagemons.value.slice(0, start))
      const next = rotated.find(m => !m.busy) || null
      activeShlagemon.value = next
    }
  }

  function setShlagemons(mons: DexShlagemon[]) {
    shlagemons.value = [...mons]
    recomputeHighestLevel()
  }

  function reset() {
    shlagemons.value = []
    activeShlagemon.value = null
    highestLevel.value = 0
  }

  /** Rend des PV à `target`, le principal par défaut. */
  function healActive(amount: number, target: DexShlagemon | null = activeShlagemon.value) {
    if (!target)
      return
    const max = maxHp(target)
    const healed = Math.min(max, target.hpCurrent + amount)
    // Boss final : annoncer le soin avant de l'appliquer (voir stores/finalBoss).
    useFinalBossStore().recordHeal(target.id, healed - target.hpCurrent)
    target.hpCurrent = healed
  }

  /**
   * Heal a Shlagémon (the active one by default) by a percentage of its maximum HP.
   *
   * @param percent - Percentage of max HP to restore.
   * @param target - Shlagémon to heal.
   */
  function healActivePercent(percent: number, target: DexShlagemon | null = activeShlagemon.value) {
    if (!target || percent <= 0)
      return
    const amount = Math.max(1, Math.round((maxHp(target) * Math.min(percent, 100)) / 100))
    healActive(amount, target)
  }

  function removeEffect(id: number) {
    const idx = effects.value.findIndex(e => e.id === id)
    if (idx === -1)
      return
    const effect = effects.value[idx]
    effect.timeout?.stop?.()
    effects.value.splice(idx, 1)
    if (effect.type === 'vitality' && activeShlagemon.value) {
      const max = maxHp(activeShlagemon.value)
      if (activeShlagemon.value.hpCurrent > max)
        activeShlagemon.value.hpCurrent = max
    }
  }

  function cleanupEffects() {
    // Pendant la pause (arène), le temps ne s'écoule pas : rien n'expire.
    if (suspendedAt.value !== null)
      return
    const now = Date.now()
    effects.value.slice().forEach((e) => {
      if (e.expiresAt <= now)
        removeEffect(e.id)
    })
  }

  /**
   * Met les potions de stat en pause : leurs bonus tombent à 0 et leur minuteur
   * est gelé, sans rien supprimer. À appeler à l'entrée en arène.
   */
  function suspendEffects() {
    if (suspendedAt.value !== null)
      return
    suspendedAt.value = Date.now()
    effects.value.forEach(e => e.timeout?.stop?.())
  }

  /** Reprend les potions : la durée passée en pause est ajoutée à chaque expiration. */
  function resumeEffects() {
    const since = suspendedAt.value
    if (since === null)
      return
    const now = Date.now()
    const delta = Math.max(0, now - since)
    suspendedAt.value = null
    effects.value.slice().forEach((e) => {
      if (e.permanent)
        return
      e.expiresAt += delta
      e.timeout?.stop?.()
      e.timeout = useTimeoutFn(() => removeEffect(e.id), Math.max(0, e.expiresAt - now)) as Stoppable
    })
    cleanupEffects()
  }

  function clearEffects() {
    effects.value.slice().forEach(e => removeEffect(e.id))
  }

  function boostDefense(
    percent: number,
    icon?: string,
    iconClass?: string,
    duration = 600000,
  ) {
    cleanupEffects()
    const now = Date.now()
    const existing = effects.value.find(e => e.type === 'defense')
    if (existing) {
      if (existing.percent === percent) {
        existing.total = Math.max(0, existing.expiresAt - now) + duration
        existing.expiresAt += duration
        existing.timeout?.stop?.()
        existing.timeout = useTimeoutFn(() => removeEffect(existing.id), existing.expiresAt - now) as Stoppable
        return
      }
      removeEffect(existing.id)
    }
    const id = Date.now() + Math.random()
    const effect: ActiveEffect = {
      id,
      type: 'defense',
      percent,
      icon,
      iconClass,
      expiresAt: now + duration,
      total: duration,
      timeout: useTimeoutFn(() => removeEffect(id), duration) as Stoppable,
    }
    effects.value.push(effect)
  }

  function boostAttack(
    percent: number,
    icon?: string,
    iconClass?: string,
    duration = 600000,
  ) {
    cleanupEffects()
    const now = Date.now()
    const existing = effects.value.find(e => e.type === 'attack')
    if (existing) {
      if (existing.percent === percent) {
        existing.total = Math.max(0, existing.expiresAt - now) + duration
        existing.expiresAt += duration
        existing.timeout?.stop?.()
        existing.timeout = useTimeoutFn(() => removeEffect(existing.id), existing.expiresAt - now) as Stoppable
        return
      }
      removeEffect(existing.id)
    }
    const id = Date.now() + Math.random()
    const effect: ActiveEffect = {
      id,
      type: 'attack',
      percent,
      icon,
      iconClass,
      expiresAt: now + duration,
      total: duration,
      timeout: useTimeoutFn(() => removeEffect(id), duration) as Stoppable,
    }
    effects.value.push(effect)
  }

  function boostVitality(
    percent: number,
    icon?: string,
    iconClass?: string,
    duration = 600000,
  ) {
    cleanupEffects()
    const now = Date.now()
    const existing = effects.value.find(e => e.type === 'vitality')
    if (existing) {
      if (existing.percent === percent) {
        existing.total = Math.max(0, existing.expiresAt - now) + duration
        existing.expiresAt += duration
        existing.timeout?.stop?.()
        existing.timeout = useTimeoutFn(() => removeEffect(existing.id), existing.expiresAt - now) as Stoppable
        return
      }
      removeEffect(existing.id)
    }
    const id = Date.now() + Math.random()
    const effect: ActiveEffect = {
      id,
      type: 'vitality',
      percent,
      icon,
      iconClass,
      expiresAt: now + duration,
      total: duration,
      timeout: useTimeoutFn(() => removeEffect(id), duration) as Stoppable,
    }
    effects.value.push(effect)
  }

  function boostXp(
    percent: number,
    icon?: string,
    iconClass?: string,
    duration = 600000,
  ) {
    cleanupEffects()
    const now = Date.now()
    const existing = effects.value.find(e => e.type === 'xp')
    if (existing) {
      if (existing.percent === percent) {
        existing.total = Math.max(0, existing.expiresAt - now) + duration
        existing.expiresAt += duration
        existing.timeout?.stop?.()
        existing.timeout = useTimeoutFn(() => removeEffect(existing.id), existing.expiresAt - now) as Stoppable
        return
      }
      removeEffect(existing.id)
    }
    const id = Date.now() + Math.random()
    const effect: ActiveEffect = {
      id,
      type: 'xp',
      percent,
      icon,
      iconClass,
      expiresAt: now + duration,
      total: duration,
      amount: 0,
      timeout: useTimeoutFn(() => removeEffect(id), duration) as Stoppable,
    }
    effects.value.push(effect)
  }

  function boostCapture(
    percent: number,
    icon?: string,
    iconClass?: string,
    duration = 600000,
  ) {
    cleanupEffects()
    const now = Date.now()
    const existing = effects.value.find(e => e.type === 'capture')
    if (existing) {
      if (existing.percent === percent) {
        existing.total = Math.max(0, existing.expiresAt - now) + duration
        existing.expiresAt += duration
        existing.timeout?.stop?.()
        existing.timeout = useTimeoutFn(() => removeEffect(existing.id), existing.expiresAt - now) as Stoppable
        return
      }
      removeEffect(existing.id)
    }
    const id = Date.now() + Math.random()
    const effect: ActiveEffect = {
      id,
      type: 'capture',
      percent,
      icon,
      iconClass,
      expiresAt: now + duration,
      total: duration,
      timeout: useTimeoutFn(() => removeEffect(id), duration) as Stoppable,
    }
    effects.value.push(effect)
  }

  function applyOdorElixir(mon: DexShlagemon) {
    if (mon.rarityFollowsLevel)
      return
    mon.rarityFollowsLevel = true
    const before = mon.rarity
    mon.rarity = mon.lvl
    maybePlayRaritySfx(mon, before)
    applyStats(mon)
    applyCurrentStats(mon)
  }

  function toggleShiny(mon: DexShlagemon): boolean | null {
    const target = shlagemons.value.find(m => m.id === mon.id)
    if (!target)
      return null
    const nextState = !target.isShiny
    target.isShiny = nextState
    mon.isShiny = nextState
    return nextState
  }

  const evolutionStore = useEvolutionStore()

  function applyEvolution(mon: DexShlagemon, to: BaseShlagemon) {
    const existing = shlagemons.value.find(m => m.base.id === to.id && m.id !== mon.id)
    if (existing) {
      existing.captureCount += 1
      // Les compteurs de la forme qui disparaît rejoignent ceux de la survivante.
      existing.record = mergeRecords(existing.record, mergeRecords(mon.record, { captures: (mon.captureCount ?? 1) - 1 }))
      const previousRarity = existing.rarity
      existing.isShiny ||= mon.isShiny
      if (mon.ultraUnlocked || mon.isUltra) {
        existing.ultraUnlocked = true
        existing.isUltra ||= mon.isUltra
      }
      existing.implants = mergeImplants(existing.implants, mon.implants)
      if (mon.defeatedSpecies?.length) {
        existing.defeatedSpecies = [
          ...new Set([
            ...(existing.defeatedSpecies ?? []),
            ...mon.defeatedSpecies,
          ]),
        ]
      }
      existing.rarity = Math.max(existing.rarity, mon.rarity)
      keepBestGenes(existing, mon)
      if (existing.rarity !== previousRarity) {
        maybePlayRaritySfx(existing, previousRarity)
        toast(i18n.global.t('stores.shlagedex.rarityReached', {
          name: i18n.global.t(existing.base.name),
          rarity: existing.rarity,
        }), {
          category: 'shlagemon',
          level: 1,
          action: openShlagemonAction(existing),
        })
      }
      applyStats(existing)
      if (mon.lvl > existing.lvl) {
        existing.lvl = mon.lvl
        existing.xp = mon.xp
      }
      else if (mon.lvl === existing.lvl) {
        existing.xp = Math.max(existing.xp, mon.xp)
      }
      applyCurrentStats(existing)
      existing.hpCurrent = maxHp(existing)
      if (mon.heldItemId) {
        const itemId = mon.heldItemId
        equipment.unequip(mon.id)
        equipment.equip(existing.id, itemId)
      }
      const index = shlagemons.value.findIndex(m => m.id === mon.id)
      if (index !== -1)
        shlagemons.value.splice(index, 1)
      useArenaStore().remapMon(mon.id, existing.id)
      if (activeShlagemon.value?.id === mon.id)
        activeShlagemon.value = existing
      existing.isNew = true
      recomputeHighestLevel()
    }
    else {
      mon.base = to
      applyStats(mon)
      applyCurrentStats(mon)
      mon.hpCurrent = maxHp(mon)
      mon.captureDate = new Date().toISOString()
      if ((mon.captureCount ?? 1) > 1)
        mon.record = mergeRecords(mon.record, { captures: mon.captureCount - 1 })
      mon.captureCount = 1
      mon.isNew = true
      toast(i18n.global.t('stores.shlagedex.evolved', {
        name: i18n.global.t(mon.base.name),
      }), {
        category: 'shlagemon',
        level: 1,
        action: openShlagemonAction(mon),
      })
    }
  }

  async function checkEvolution(mon: DexShlagemon): Promise<boolean> {
    const evolutions = (mon.base.evolutions ?? (mon.base.evolution
      ? [mon.base.evolution]
      : []))
      .filter(e => e.base.id !== mon.base.id)
    const evo = evolutions.find(e => e.condition.type === 'lvl' && mon.lvl >= e.condition.value)
    if (!evo || !mon.allowEvolution)
      return false
    const run = async () => {
      const accepted = await evolutionStore.requestEvolution(mon, evo.base)
      // Le Shlagémon a pu fusionner / disparaître pendant l'attente de la file.
      if (accepted && shlagemons.value.some(m => m.id === mon.id))
        applyEvolution(mon, evo.base)
    }
    // En combat, en arène ou en mini-jeu : on ne coupe pas le joueur, la file attend.
    if (evolutionStore.holdIfBusy(mon, run))
      return true
    await run()
    return true
  }

  async function evolveWithItem(mon: DexShlagemon, item: Item) {
    const evolutions = (mon.base.evolutions ?? (mon.base.evolution
      ? [mon.base.evolution]
      : []))
      .filter(e => e.base.id !== mon.base.id)
    const evo = evolutions.find(e => e.condition.type === 'item' && e.condition.value.id === item.id)
    if (!evo)
      return false
    const accepted = await evolutionStore.requestEvolution(mon, evo.base)
    if (!accepted || !shlagemons.value.some(m => m.id === mon.id))
      return false
    applyEvolution(mon, evo.base)
    return true
  }

  /**
   * XP actually credited to a Shlagémon for a raw amount, once its held item
   * bonus and the out-levelled penalty are applied.
   *
   * @param mon - Shlagémon receiving the XP.
   * @param amount - Raw XP amount.
   * @param enemyLevel - Level of the defeated opponent, if any.
   * @returns The effective XP amount.
   */
  function effectiveXpGain(mon: DexShlagemon, amount: number, enemyLevel?: number): number {
    // Concentré d'expérience de Slip Road : rien ne rentre pendant 24 h.
    if (mon.xpFrozenUntil && Date.now() < mon.xpFrozenUntil)
      return 0
    // XP bloquée par le joueur (case de la fiche) : aucun gain, d'où que vienne l'XP.
    if (mon.xpLocked)
      return 0
    const bonus = wearableBonus(mon.heldItemId, 'xp')
    if (bonus)
      amount = Math.round(amount * (1 + bonus / 100))
    // Sur-niveau : voir utils/xpPenalty (écart avec l'adversaire, partout).
    return Math.max(amount > 0
      ? 1
      : 0, Math.round(amount * xpPenaltyFactor(mon.lvl, enemyLevel)))
  }

  async function gainXp(
    mon: DexShlagemon,
    amount: number,
    maxLevel = anomaly.maxLevel,
    healPercent = 100,
    enemyLevel?: number,
    silent = false,
  ): Promise<number> {
    if (mon.lvl >= maxLevel)
      return 0
    const startLevel = mon.lvl
    amount = effectiveXpGain(mon, amount, enemyLevel)
    mon.xp += amount
    let evolutionRequested = false
    while (mon.lvl < maxLevel && mon.xp >= xpForLevel(mon.lvl)) {
      mon.xp -= xpForLevel(mon.lvl)
      mon.lvl += 1
      if (mon.rarityFollowsLevel) {
        const before = mon.rarity
        mon.rarity = mon.lvl
        maybePlayRaritySfx(mon, before)
      }
      // Une seule fois quand plusieurs niveaux tombent d'un coup.
      if (!silent && mon.lvl === startLevel + 1)
        audio.playSynthSfx('levelUp')
      const prevHp = mon.hpCurrent
      if (mon.rarityFollowsLevel)
        applyStats(mon)
      applyCurrentStats(mon)
      const healAmount = Math.round((mon.hp * healPercent) / 100)
      mon.hpCurrent = Math.min(mon.hp, prevHp + healAmount)
      updateHighestLevel(mon)
      if (!evolutionRequested)
        evolutionRequested = await checkEvolution(mon)
    }
    if (mon.lvl >= maxLevel)
      mon.xp = 0
    return mon.lvl - startLevel
  }

  /**
   * XP d'un combat contre un dresseur ou à l'arène : pas de soin complet au
   * niveau gagné, mais un soin partiel (voir `levelUpHeal`) cumulé dans `budget`.
   *
   * @param mon - Shlagémon qui gagne l'XP.
   * @param amount - XP brute.
   * @param budget - Cumul du soin déjà rendu sur ce combat (muté).
   * @param budget.usedPercent - Part des PV max déjà rendue (en %).
   * @param enemyLevel - Niveau de l'adversaire vaincu, pour la pénalité de sur-niveau.
   * @returns PV rendus (0 si aucun niveau gagné).
   */
  async function gainXpPartialHeal(
    mon: DexShlagemon,
    amount: number,
    budget: { usedPercent: number },
    enemyLevel?: number,
  ): Promise<number> {
    const levels = await gainXp(mon, amount, undefined, 0, enemyLevel)
    if (levels <= 0)
      return 0
    const res = levelUpHeal({
      levelsGained: levels,
      maxHp: maxHp(mon),
      hpCurrent: mon.hpCurrent,
      usedPercent: budget.usedPercent,
    })
    budget.usedPercent = res.usedPercent
    mon.hpCurrent += res.amount
    return res.amount
  }

  /**
   * Create and register a new Shlagémon in the player's Shlagédex.
   *
   * The function also notifies the achievements system so that capture and
   * zone-completion achievements are evaluated immediately.
   *
   * @param base - Base data of the Shlagémon to create.
   * @param shiny - Whether the created Shlagémon is shiny.
   * @returns The created DexShlagémon instance.
   */
  function createShlagemon(base: BaseShlagemon, shiny = false, origin?: CaptureOrigin) {
    const mon = createDexShlagemon(base, shiny, 1, wildLevel.highestWildLevel)
    mon.captureDate = new Date().toISOString()
    mon.captureCount = 1
    if (origin)
      mon.captureOrigin = { ...origin, baseId: base.id }
    addShlagemon(mon)
    updateHighestLevel(mon)
    notifyAchievement({ type: 'capture', shiny })
    toast(i18n.global.t('stores.shlagedex.obtained', {
      name: i18n.global.t(base.name),
    }), {
      category: 'shlagemon',
      level: 1,
      action: openShlagemonAction(mon),
    })
    return mon
  }

  function captureShlagemon(
    base: BaseShlagemon,
    shiny = false,
    rarity?: number,
    origin?: CaptureOrigin,
  ) {
    const existing = shlagemons.value.find(mon => mon.base.id === base.id)
    if (existing) {
      if (existing.rarity >= anomaly.maxRarity) {
        // Au maximum de rareté, un doublon peut encore apporter un meilleur tirage.
        const better = keepBestGenes(existing, createDexShlagemon(base, shiny))
        if (better) {
          applyCurrentStats(existing)
          existing.hpCurrent = maxHp(existing)
        }
        if (shiny && !existing.isShiny) {
          existing.captureCount += 1
          existing.isShiny = true
          toast(i18n.global.t('stores.shlagedex.obtained', {
            name: i18n.global.t(existing.base.name),
          }), {
            category: 'shlagemon',
            level: 1,
            action: openShlagemonAction(existing),
          })
        }
        else if (better) {
          existing.captureCount += 1
        }
        else {
          toast(i18n.global.t('stores.shlagedex.alreadyMax'), { category: 'shlagemon', level: 0 })
        }
        return existing
      }
      const before = existing.rarity
      const incoming = createDexShlagemon(
        base,
        shiny,
        1,
        rarity ?? wildLevel.highestWildLevel,
        rarity ?? 1,
      )
      existing.captureCount += 1
      let rarityGain = 1
      // Même règle que captureEnemy : pas plus rare = niveau intact, plus rare = perte (le niveau 1 des œufs ne reprend rien).
      let levelLoss = 0
      if (incoming.rarity > existing.rarity) {
        rarityGain = incoming.rarity - existing.rarity
        levelLoss = -duplicateLevelChange(existing.lvl, incoming.lvl, true, rarityGain, anomaly.levelLossPerRarity)
        existing.rarity = incoming.rarity
      }
      else if (existing.rarity < anomaly.maxRarity) {
        existing.rarity += 1
      }
      existing.rarity = Math.min(existing.rarity, anomaly.maxRarity)
      maybePlayRaritySfx(existing, before)
      keepBestGenes(existing, incoming)
      if (incoming.isShiny)
        existing.isShiny = true
      if (incoming.ultraUnlocked || incoming.isUltra) {
        existing.ultraUnlocked = true
        existing.isUltra ||= incoming.isUltra
      }
      existing.lvl = Math.max(1, existing.lvl - levelLoss)
      existing.xp = 0
      applyStats(existing)
      applyCurrentStats(existing)
      existing.hpCurrent = maxHp(existing)
      updateHighestLevel(existing)
      toast(rarityToastMessage(existing.base.name, rarityGain, levelLoss), {
        category: 'shlagemon',
        level: 1,
        action: openShlagemonAction(existing),
      })
      return existing
    }
    const incoming = createDexShlagemon(
      base,
      shiny,
      1,
      rarity ?? wildLevel.highestWildLevel,
      rarity ?? 1,
    )
    incoming.captureDate = new Date().toISOString()
    incoming.captureCount = 1
    if (origin)
      incoming.captureOrigin = { ...origin, baseId: base.id }
    addShlagemon(incoming)
    updateHighestLevel(incoming)
    maybePlayRaritySfx(incoming, 0)
    toast(i18n.global.t('stores.shlagedex.obtained', {
      name: i18n.global.t(incoming.base.name),
    }), {
      category: 'shlagemon',
      level: 1,
      action: openShlagemonAction(incoming),
    })
    return incoming
  }

  function mergeLegendaryProfile(existing: DexShlagemon, enemy: DexShlagemon) {
    const previousRarity = existing.rarity
    existing.isShiny ||= enemy.isShiny
    existing.rarity = Math.max(existing.rarity, enemy.rarity)
    existing.lvl = Math.max(existing.lvl, enemy.lvl)
    if (enemy.rarityFollowsLevel)
      existing.rarityFollowsLevel = true
    if (existing.rarityFollowsLevel)
      existing.rarity = existing.lvl
    keepBestGenes(existing, enemy)
    existing.xp = 0
    applyStats(existing)
    applyCurrentStats(existing)
    maybePlayRaritySfx(existing, previousRarity)
    existing.hpCurrent = maxHp(existing)
    updateHighestLevel(existing)
    toast(i18n.global.t('stores.shlagedex.statsMerged', {
      name: i18n.global.t(existing.base.name),
    }), {
      category: 'shlagemon',
      level: 1,
      action: openShlagemonAction(existing),
    })
  }

  function captureEnemy(enemy: DexShlagemon, origin?: CaptureOrigin) {
    const existing = shlagemons.value.find(mon => mon.base.id === enemy.base.id)
    // Ultra shiny : il débloque la forme ET suit la capture normale (la rareté 200 est héritée).
    if (existing && enemy.isUltra) {
      existing.ultraUnlocked = true
      existing.isUltra = true
      toast(i18n.global.t('stores.shlagedex.ultraUnlocked', {
        name: i18n.global.t(existing.base.name),
      }), {
        category: 'shlagemon',
        level: 2,
        action: openShlagemonAction(existing),
      })
    }
    if (existing) {
      const mergeLegendary = enemy.captureProfile === 'legendary' && enemy.base.speciality !== 'legendary'
      if (mergeLegendary) {
        existing.captureCount += 1
        mergeLegendaryProfile(existing, enemy)
        return existing
      }
      if (existing.rarity >= anomaly.maxRarity) {
        const better = keepBestGenes(existing, enemy)
        if (better) {
          applyCurrentStats(existing)
          existing.hpCurrent = maxHp(existing)
        }
        if (enemy.isShiny && !existing.isShiny) {
          existing.captureCount += 1
          existing.isShiny = true
          toast(i18n.global.t('stores.shlagedex.obtained', {
            name: i18n.global.t(existing.base.name),
          }), {
            category: 'shlagemon',
            level: 1,
            action: openShlagemonAction(existing),
          })
        }
        else if (better) {
          existing.captureCount += 1
        }
        else {
          toast(i18n.global.t('stores.shlagedex.alreadyMax'), { category: 'shlagemon', level: 0 })
        }
        return existing
      }
      const before = existing.rarity
      const levelBefore = existing.lvl
      existing.captureCount += 1
      let rarityGain = 1
      // Doublon pas plus rare que le nôtre : +1 de rareté, aucune perte de niveau (farm vers la rareté max).
      let levelLoss = 0
      let newLevel = existing.lvl
      if (enemy.rarity > existing.rarity) {
        rarityGain = enemy.rarity - existing.rarity
        existing.rarity = enemy.rarity
        if (enemy.lvl >= existing.lvl) {
          // Le capturé est au moins aussi haut : il garde son niveau.
          newLevel = enemy.lvl
        }
        else {
          // Le nôtre est plus haut mais le capturé est plus rare : malus de niveau, plancher = niveau du capturé.
          newLevel = existing.lvl + duplicateLevelChange(existing.lvl, enemy.lvl, true, rarityGain, anomaly.levelLossPerRarity)
          levelLoss = existing.lvl - newLevel
        }
      }
      else if (existing.rarity < anomaly.maxRarity) {
        existing.rarity += 1
      }
      existing.rarity = Math.min(existing.rarity, anomaly.maxRarity)
      maybePlayRaritySfx(existing, before)
      keepBestGenes(existing, enemy)
      existing.isShiny ||= enemy.isShiny
      existing.lvl = Math.max(1, newLevel)
      existing.xp = 0
      applyStats(existing)
      applyCurrentStats(existing)
      existing.hpCurrent = maxHp(existing)
      updateHighestLevel(existing)
      toast(rarityToastMessage(existing.base.name, rarityGain, levelLoss, Math.max(0, existing.lvl - levelBefore)), {
        category: 'shlagemon',
        level: 1,
        action: openShlagemonAction(existing),
      })
      return existing
    }
    const captured: DexShlagemon = {
      ...enemy,
      id: generateUuid(),
      hpCurrent: enemy.hp,
      captureDate: new Date().toISOString(),
      captureCount: 1,
      isNew: true,
      ...(enemy.isUltra
        ? { ultraUnlocked: true, isUltra: true }
        : {}),
      captureOrigin: origin
        ? { ...origin, baseId: enemy.base.id }
        : undefined,
    }
    addShlagemon(captured)
    updateHighestLevel(captured)
    maybePlayRaritySfx(captured, 0)
    toast(i18n.global.t('stores.shlagedex.obtained', {
      name: i18n.global.t(captured.base.name),
    }), {
      category: 'shlagemon',
      level: 1,
      action: openShlagemonAction(captured),
    })
    return captured
  }

  function releaseShlagemon(mon: DexShlagemon, options: { silent?: boolean } = {}) {
    const index = shlagemons.value.findIndex(m => m.id === mon.id)
    if (index === -1)
      return
    // Relâcher le dernier Shlagémon laisserait un écran de combat vide sans issue.
    if (shlagemons.value.length <= 1) {
      toast(i18n.global.t('stores.shlagedex.lastOne'), { category: 'shlagemon', level: 0, pop: true })
      return
    }
    equipment.unequip(mon.id)
    shlagemons.value.splice(index, 1)
    if (activeShlagemon.value?.id === mon.id)
      activeShlagemon.value = shlagemons.value[0] || null
    recomputeHighestLevel()
    if (options.silent)
      return
    toast(i18n.global.t('stores.shlagedex.released', {
      name: i18n.global.t(mon.base.name),
    }), { category: 'shlagemon', level: 0, pop: true })
  }

  return {
    suspendedAt,
    completionPercent,
    shlagemons,
    activeShlagemon,
    highestLevel,
    accessibleBaseIds,
    capturedBaseIds,
    averageLevel,
    potentialCompletionPercent,
    bonusPercent,
    baseBonusPercent,
    teamMalusPercent: teamMalusValue,
    bonusMultiplier,
    newCount,
    markSeen,
    markAllSeen,
    addShlagemon,
    setBusy,
    setActiveShlagemon,
    setShlagemons,
    reset,
    createShlagemon,
    captureShlagemon,
    captureEnemy,
    releaseShlagemon,
    gainXp,
    gainXpPartialHeal,
    healActive,
    healActivePercent,
    boostDefense,
    boostAttack,
    boostVitality,
    boostXp,
    boostCapture,
    applyOdorElixir,
    toggleShiny,
    effectiveAttack,
    restedAttack,
    effectiveDefense,
    maxHp,
    recordDefeat,
    xpGainForLevel,
    effectiveXpGain,
    captureBonusPercent,
    clearEffects,
    effects,
    effectsSuspended,
    suspendEffects,
    resumeEffects,
    evolveWithItem,
    removeEffect,
  }
}, {
  persist: {
    serializer: shlagedexSerializer,
    afterHydrate(ctx) {
      const store = ctx.store as ReturnType<typeof useShlagedexStore>
      // Un rechargement ferme l'arène : on rend les potions avant de juger leur expiration.
      const since = store.suspendedAt as number | null
      if (since !== null && since !== undefined) {
        const gap = Math.max(0, Date.now() - since)
        store.effects.forEach((e) => {
          if (!e.permanent)
            e.expiresAt += gap
        })
        store.suspendedAt = null
      }
      const now = Date.now()
      store.effects.slice().forEach((e) => {
        const effect = e as ActiveEffect
        if (effect.expiresAt <= now) {
          store.removeEffect(effect.id)
          return
        }
        if (typeof effect.timeout?.stop !== 'function')
          effect.timeout = useTimeoutFn(() => store.removeEffect(effect.id), effect.expiresAt - now) as Stoppable
      })
      store.shlagemons.forEach((m) => {
        if (m.isNew === undefined)
          m.isNew = false
      })
      // Shlagémons obtenus avant le tirage individuel : ils le reçoivent une fois.
      store.shlagemons.forEach(assignLegacyGenes)
      if (store.activeShlagemon)
        assignLegacyGenes(store.activeShlagemon)
    },
  } as PersistedStateOptions,
})
