import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'
import { multiExp as multiExpItem } from '~/data/items'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { isExhausted, MULTI_EXP_MAX_LEVEL_GAP, multiExpBlock } from '~/utils/fatigue'
import { openAction } from '~/utils/notificationActions'
import { hasShiny } from '~/utils/shiny'

/** Badge (arena id) whose victory unlocks the Multi-EXP. */
export const MULTI_EXP_UNLOCK_ARENA = 'arena40'
/** Share of the XP received by a single Shlagémon in the list, in percent. */
export const MULTI_EXP_MAX_SHARE = 50
/** Total XP pool with a single slot, in percent. */
export const MULTI_EXP_BASE_POOL = 50
/** Extra pool granted by each slot beyond the first, in percent. */
export const MULTI_EXP_POOL_PER_SLOT = 10

/** Temps d'affichage du gain d'XP sur la carte d'un membre, en millisecondes. */
export const MULTI_EXP_GAIN_MS = 1500

/** Dernier gain d'un membre ; `seq` change à chaque victoire pour rejouer l'animation. */
export interface MultiExpGain {
  amount: number
  seq: number
}

/** Plus grosse part (en %) de son gain que le principal cède à la liste. */
export const MULTI_EXP_MAX_ACTIVE_COST = 50

export type MultiExpObjectiveKind = 'captures' | 'badge' | 'kings' | 'rarity' | 'shiny'

export interface MultiExpObjective {
  id: string
  kind: MultiExpObjectiveKind
  /** Value to reach. For `badge`, the arena id is stored in `arenaId`. */
  target: number
  arenaId?: string
}

/** Each completed objective opens one more slot in the Multi-EXP list. */
export const multiExpObjectives: readonly MultiExpObjective[] = [
  { id: 'captures-60', kind: 'captures', target: 60 },
  { id: 'captures-85', kind: 'captures', target: 85 },
  { id: 'kings-12', kind: 'kings', target: 12 },
  {
    id: 'badge-arena60',
    kind: 'badge',
    target: 1,
    arenaId: 'arena60',
  },
  { id: 'captures-100', kind: 'captures', target: 100 },
  { id: 'shiny-5', kind: 'shiny', target: 5 },
  { id: 'captures-120', kind: 'captures', target: 120 },
  {
    id: 'badge-arena80',
    kind: 'badge',
    target: 1,
    arenaId: 'arena80',
  },
  { id: 'kings-18', kind: 'kings', target: 18 },
  { id: 'rarity-100', kind: 'rarity', target: 1 },
]

/**
 * XP percentage received by each Shlagémon of the list.
 *
 * The pool grows with the unlocked slots and is split between the receivers,
 * without ever exceeding {@link MULTI_EXP_MAX_SHARE} for a single one: opening
 * a slot never slows down a list that is already in use.
 */
export function multiExpSharePercent(slots: number, receivers: number): number {
  if (slots <= 0 || receivers <= 0)
    return 0
  const pool = MULTI_EXP_BASE_POOL + MULTI_EXP_POOL_PER_SLOT * (slots - 1)
  return Math.min(MULTI_EXP_MAX_SHARE, pool / receivers)
}

export const useMultiExpStore = defineStore('multiExp', () => {
  const dex = useShlagedexStore()
  const player = usePlayerStore()
  const progress = useZoneProgressStore()
  const equipment = useEquipmentStore()
  const inventory = useInventoryStore()

  /** Shlagémons registered in the list, by DexShlagemon id. */
  const memberIds = ref<string[]>([])
  /** The player owned the former single-holder Multi-EXP item. */
  const legacyUnlocked = ref(false)
  /** Highest slot count already announced, to toast new slots once. */
  const announcedSlots = ref(0)
  /** Incrémenté quand un membre part tout seul (occupé, épuisé). */
  const autoRemoved = ref(0)

  /** Coupé par le joueur : équipe et réglages gardés, toute l'XP au principal. */
  const paused = ref(false)

  /** Gains à montrer sur les cartes, par id : éphémères, jamais sauvegardés. */
  const gains = ref<Record<string, MultiExpGain>>({})
  const gainTimers = new Map<string, ReturnType<typeof setTimeout>>()
  let gainSeq = 0

  function showGain(id: string, amount: number) {
    if (amount <= 0)
      return
    gains.value[id] = { amount, seq: ++gainSeq }
    clearTimeout(gainTimers.get(id))
    gainTimers.set(id, setTimeout(() => {
      delete gains.value[id]
      gainTimers.delete(id)
    }, MULTI_EXP_GAIN_MS))
  }

  const unlocked = computed(() => legacyUnlocked.value || player.hasBadge(MULTI_EXP_UNLOCK_ARENA))

  function objectiveProgress(objective: MultiExpObjective): number {
    switch (objective.kind) {
      case 'captures':
        return dex.shlagemons.length
      case 'kings':
        return Object.values(progress.kingsDefeated).filter(Boolean).length
      case 'badge':
        return objective.arenaId && player.hasBadge(objective.arenaId)
          ? 1
          : 0
      case 'rarity':
        return dex.shlagemons.some(m => m.rarity >= 100)
          ? 1
          : 0
      case 'shiny':
        return dex.shlagemons.filter(m => hasShiny(m)).length
    }
  }

  const objectives = computed(() => multiExpObjectives.map((objective) => {
    const current = objectiveProgress(objective)
    return {
      ...objective,
      current: Math.min(current, objective.target),
      done: current >= objective.target,
    }
  }))

  const completedCount = computed(() => objectives.value.filter(o => o.done).length)
  const maxSlots = multiExpObjectives.length + 1
  const slots = computed(() => unlocked.value
    ? 1 + completedCount.value
    : 0)

  /** Registered Shlagémons that still exist, in list order, capped by the slots. */
  const members = computed<DexShlagemon[]>(() => memberIds.value
    .map(id => dex.shlagemons.find(m => m.id === id))
    .filter((m): m is DexShlagemon => !!m)
    .slice(0, slots.value))

  const fatigue = useFatigueStore()

  const anomaly = useAnomalyStore()

  /**
   * XP qui serait perdue : niveau au plafond ou XP gelée (concentré de Slip Road).
   * Un tel membre ne doit pas compter comme receveur, sinon sa part part à la
   * poubelle et le principal la cède quand même.
   */
  function wasted(mon: DexShlagemon): 'maxed' | 'frozen' | null {
    if (mon.lvl >= anomaly.maxLevel)
      return 'maxed'
    return mon.xpFrozenUntil && fatigue.now < mon.xpFrozenUntil
      ? 'frozen'
      : null
  }

  /**
   * Pourquoi un membre ne reçoit pas d'XP : le principal a la sienne, un épuisé
   * ne reçoit plus rien, un Shlagémon à plus de 30 niveaux sous le principal
   * est trop faible pour profiter de ce que l'autre apprend, et un niveau au
   * plafond ou une XP gelée ne peut plus rien encaisser.
   */
  function status(mon: DexShlagemon): 'gains' | 'principal' | 'exhausted' | 'tooLow' | 'locked' | 'maxed' | 'frozen' {
    const principal = dex.activeShlagemon
    if (principal?.id === mon.id)
      return 'principal'
    if (mon.xpLocked)
      return 'locked'
    return multiExpBlock(mon, principal?.lvl ?? 0, fatigue.now) ?? wasted(mon) ?? 'gains'
  }

  /** Members that receive XP: the active Shlagémon already gets its own. */
  const receivers = computed(() => paused.value
    ? []
    : members.value.filter(m => status(m) === 'gains'))
  /**
   * Membres qui ne gagnent pas d'XP pour une raison qui se règle en les retirant :
   * trop faibles, épuisés, au niveau maximum ou occupés. Le principal et les XP bloquées (choix du
   * joueur) ne comptent pas.
   */
  interface Ineligible { mon: DexShlagemon, reason: 'tooLow' | 'exhausted' | 'maxed' | 'busy' }
  const ineligible = computed<Ineligible[]>(() => {
    const list: Ineligible[] = []
    for (const mon of members.value) {
      const st = status(mon)
      if (st === 'principal' || st === 'locked')
        continue
      if (mon.busy)
        list.push({ mon, reason: 'busy' })
      else if (st === 'tooLow' || st === 'exhausted' || st === 'maxed')
        list.push({ mon, reason: st })
    }
    return list
  })

  const sharePercent = computed(() => multiExpSharePercent(slots.value, receivers.value.length))
  const poolPercent = computed(() => slots.value
    ? MULTI_EXP_BASE_POOL + MULTI_EXP_POOL_PER_SLOT * (slots.value - 1)
    : 0)
  const isFull = computed(() => members.value.length >= slots.value)

  /**
   * Part de l'XP que le Shlagémon principal garde : il en cède la moitié de ce
   * qui part vers la liste, jusqu'à la moitié de son gain. Sans receveur, il garde tout.
   */
  const activeKeepRatio = computed(() => {
    const given = sharePercent.value * receivers.value.length
    return 1 - Math.min(MULTI_EXP_MAX_ACTIVE_COST, given / 2) / 100
  })

  /** XP réellement créditée au principal pour une XP brute (voir `activeKeepRatio`). */
  function keptXp(xp: number): number {
    return Math.max(xp > 0
      ? 1
      : 0, Math.round(xp * activeKeepRatio.value))
  }

  /** Couper ou remettre le Multi-EXP, avec une confirmation courte. */
  function setPaused(value: boolean) {
    if (paused.value === value)
      return
    paused.value = value
    toast.success(i18n.global.t(`stores.multiExp.${value ? 'paused' : 'resumed'}`), {
      category: 'shlagemon',
      level: 0,
      pop: true,
    })
  }

  function isMember(id: string) {
    return members.value.some(m => m.id === id)
  }

  /** Un Shlagémon occupé (élevage, dojo, expédition…) ne peut pas rejoindre la liste. */
  function isBusy(id: string) {
    return !!dex.shlagemons.find(m => m.id === id)?.busy
  }

  /** Un épuisé (fatigue 100 %) ne peut pas non plus rejoindre la liste. */
  function isTired(id: string) {
    const mon = dex.shlagemons.find(m => m.id === id)
    return !!mon && isExhausted(mon, Date.now())
  }

  /**
   * Niveaux qu'il manque à ce Shlagémon pour profiter du Multi-EXP avec le
   * principal actuel (0 s'il est éligible, ou s'il est le principal).
   */
  function levelsToEligible(mon: DexShlagemon): number {
    const principal = dex.activeShlagemon
    if (!principal || principal.id === mon.id)
      return 0
    return Math.max(0, principal.lvl - MULTI_EXP_MAX_LEVEL_GAP - mon.lvl)
  }

  /** Trop faible pour rejoindre la liste avec le principal actuel. */
  function isTooLow(id: string) {
    const mon = dex.shlagemons.find(m => m.id === id)
    return !!mon && levelsToEligible(mon) > 0
  }

  /**
   * Ce que changerait un nouveau principal pour la liste : ceux qui cessent de
   * recevoir de l'XP (devenus trop faibles) et ceux qui la retrouvent.
   * L'ancien principal compte parmi ces derniers s'il est dans la liste.
   */
  function principalImpact(next: DexShlagemon): { loses: DexShlagemon[], gains: DexShlagemon[] } {
    const loses: DexShlagemon[] = []
    const gains: DexShlagemon[] = []
    if (!unlocked.value || paused.value || dex.activeShlagemon?.id === next.id)
      return { loses, gains }
    for (const mon of members.value) {
      if (mon.id === next.id || mon.xpLocked)
        continue
      const was = status(mon) === 'gains'
      const will = !wasted(mon) && multiExpBlock(mon, next.lvl, fatigue.now) === null
      if (was && !will)
        loses.push(mon)
      else if (!was && will)
        gains.push(mon)
    }
    return { loses, gains }
  }

  /**
   * Un trop faible peut être ajouté : il reste inactif (grisé) tant que l'écart
   * dépasse 30 niveaux, et devient actif en changeant de principal. Occupés et
   * épuisés restent refusés : des watchers les retireraient aussitôt.
   */
  function add(id: string) {
    if (!unlocked.value || isMember(id) || isFull.value || isBusy(id) || isTired(id))
      return false
    if (!dex.shlagemons.some(m => m.id === id))
      return false
    memberIds.value = [
      ...members.value.map(m => m.id),
      id,
    ]
    return true
  }

  function remove(id: string) {
    memberIds.value = memberIds.value.filter(m => m !== id)
  }

  /** Retire d'un coup tous les membres non éligibles ; renvoie ceux retirés. */
  function removeIneligible(keepTooLow = false): DexShlagemon[] {
    const gone = ineligible.value.filter(i => !keepTooLow || i.reason !== 'tooLow').map(i => i.mon)
    const ids = new Set(gone.map(m => m.id))
    memberIds.value = memberIds.value.filter(id => !ids.has(id))
    return gone
  }

  /** Retire `outId` de la liste et y met `inId` à sa place, en un seul geste. */
  function replace(outId: string, inId: string) {
    if (!unlocked.value || !isMember(outId) || isMember(inId) || isBusy(inId) || isTired(inId))
      return false
    if (!dex.shlagemons.some(m => m.id === inId))
      return false
    memberIds.value = members.value.map(m => m.id === outId
      ? inId
      : m.id)
    return true
  }

  /** Remplace toute la liste (remplissage automatique, annulation). */
  function setTeam(ids: readonly string[]) {
    memberIds.value = ids.filter(id => dex.shlagemons.some(m => m.id === id)).slice(0, slots.value)
  }

  function toggle(id: string) {
    if (isMember(id)) {
      remove(id)
      return true
    }
    return add(id)
  }

  /**
   * Give their share of a battle's XP to the members of the list.
   *
   * @param xp - Raw XP earned by the active Shlagémon.
   * @param enemyLevel - Level of the defeated opponent, for the out-levelled penalty of each receiver.
   * @param trainerTeamSize - Dresseur / arène : taille de l'équipe adverse (fatigue), et soin
   * partiel au niveau gagné au lieu du soin complet.
   */
  async function distribute(xp: number, enemyLevel?: number, trainerTeamSize?: number) {
    // Chaque victoire fatigue le principal et ceux qui profitent de l'XP.
    fatigue.recordWin(dex.activeShlagemon, receivers.value, trainerTeamSize)
    const percent = sharePercent.value
    if (!percent)
      return
    const amount = Math.round(xp * percent / 100)
    if (amount <= 0)
      return
    // Avant le gain : la pénalité de sur-niveau dépend du niveau actuel.
    for (const mon of receivers.value)
      showGain(mon.id, dex.effectiveXpGain(mon, amount, enemyLevel))
    // En parallèle : tous les niveaux sont gagnés d'un coup et les évolutions
    // arrivent ensemble dans la file de `useEvolutionStore` (présentées une à une).
    await Promise.all([...receivers.value].map(mon => trainerTeamSize
      ? dex.gainXpPartialHeal(mon, amount, { usedPercent: 0 }, enemyLevel)
      : dex.gainXp(mon, amount, undefined, undefined, enemyLevel)))
  }

  /**
   * Saves from before the list held the Multi-EXP as an item: the holder joins
   * the list and the item leaves the inventory and the held-item slot.
   */
  function migrateLegacy() {
    const holderId = equipment.getHolder(multiExpItem.id)
    if (holderId) {
      const mon = dex.shlagemons.find(m => m.id === holderId)
      if (mon && mon.heldItemId === multiExpItem.id)
        mon.heldItemId = null
      equipment.holders[multiExpItem.id] = null
      legacyUnlocked.value = true
      if (!memberIds.value.includes(holderId))
        memberIds.value = [holderId, ...memberIds.value]
    }
    if ((inventory.items[multiExpItem.id] || 0) > 0) {
      inventory.remove(multiExpItem.id, inventory.items[multiExpItem.id])
      legacyUnlocked.value = true
    }
  }

  watch(
    () => [
      equipment.getHolder(multiExpItem.id),
      inventory.items[multiExpItem.id],
    ],
    migrateLegacy,
    { immediate: true },
  )

  // Forget released Shlagémons so their slot frees up.
  watch(
    () => dex.shlagemons.length,
    () => {
      const ids = new Set(dex.shlagemons.map(m => m.id))
      if (memberIds.value.some(id => !ids.has(id))) {
        memberIds.value = memberIds.value.filter(id => ids.has(id))
        // Relâché ou fusionné en évoluant : la place peut être reprise.
        autoRemoved.value += 1
      }
    },
  )

  /**
   * Un Shlagémon qui part en élevage, au dojo ou en expédition quitte la liste
   * (il ne peut plus recevoir d'XP) ; couvre aussi les vieilles sauvegardes où
   * un occupé est encore enregistré. Le joueur est prévenu.
   */
  watch(
    () => paused.value
      ? ''
      : dex.shlagemons.filter(m => m.busy && memberIds.value.includes(m.id)).map(m => m.id).join(','),
    (key) => {
      if (!key)
        return
      const gone = dex.shlagemons.filter(m => m.busy && memberIds.value.includes(m.id))
      memberIds.value = memberIds.value.filter(id => !gone.some(m => m.id === id))
      autoRemoved.value += 1
      const names = gone.map(m => i18n.global.t(m.base.name)).join(', ')
      toast.warning(i18n.global.t('stores.multiExp.busyRemoved', { names, count: gone.length }), {
        category: 'shlagemon',
        level: 1,
        action: openAction('multiExp'),
      })
    },
    { immediate: true },
  )

  /**
   * Un Shlagémon qui s'épuise (fatigue 100 %) quitte la liste : il ne gagnerait
   * plus d'XP de toute façon. Il peut y revenir à la main une fois rétabli.
   */
  watch(
    () => paused.value
      ? ''
      : dex.shlagemons.filter(m => memberIds.value.includes(m.id) && isExhausted(m, Date.now())).map(m => m.id).join(','),
    (key) => {
      if (!key)
        return
      const gone = dex.shlagemons.filter(m => memberIds.value.includes(m.id) && isExhausted(m, Date.now()))
      memberIds.value = memberIds.value.filter(id => !gone.some(m => m.id === id))
      autoRemoved.value += 1
      const names = gone.map(m => i18n.global.t(m.base.name)).join(', ')
      toast.warning(i18n.global.t('stores.multiExp.exhaustedRemoved', { names, count: gone.length }), {
        category: 'shlagemon',
        level: 1,
        action: openAction('multiExp'),
      })
    },
    { immediate: true },
  )

  watch(slots, (value) => {
    if (value <= announcedSlots.value)
      return
    // The first slot is announced by the unlock dialog.
    if (announcedSlots.value > 0) {
      toast.success(i18n.global.t('stores.multiExp.newSlot', { slots: value }), {
        category: 'shlagemon',
        level: 1,
        action: openAction('multiExp'),
      })
    }
    announcedSlots.value = value
  }, { immediate: true })

  function reset() {
    memberIds.value = []
    legacyUnlocked.value = false
    announcedSlots.value = 0
    paused.value = false
  }

  return {
    memberIds,
    legacyUnlocked,
    announcedSlots,
    autoRemoved,
    paused,
    gains,
    setPaused,
    wasted,
    setTeam,
    unlocked,
    objectives,
    completedCount,
    maxSlots,
    slots,
    members,
    receivers,
    ineligible,
    removeIneligible,
    sharePercent,
    poolPercent,
    isFull,
    isMember,
    isBusy,
    isTired,
    isTooLow,
    levelsToEligible,
    principalImpact,
    add,
    remove,
    replace,
    toggle,
    distribute,
    status,
    activeKeepRatio,
    keptXp,
    migrateLegacy,
    reset,
  }
}, {
  persist: {
    pick: [
      'memberIds',
      'legacyUnlocked',
      'announcedSlots',
      'paused',
    ],
  },
})
