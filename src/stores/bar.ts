import type { BarContext, BarConversation, BarGossip, BarPatron, BarTalk } from '~/type/bar'
import type { SavageZone, SavageZoneId, VillageZoneId } from '~/type/zone'
import { defineStore } from 'pinia'
import { getArenaByZoneId } from '~/data/arenas'
import { barGossips } from '~/data/bar/gossips'
import { barPatrons } from '~/data/bar/patrons'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { notifyAchievement } from '~/stores/achievements'
import { addDrink, drunkLevel as drunkLevelAt, pickGossip, roundPrice as priceOfRound } from '~/utils/barRound'

/** A patron sitting at a bar now, with the talk they would have. */
export interface BarSeat {
  readonly patron: BarPatron
  /** Talk offered now: the first unlocked one not heard yet, else the last heard. */
  readonly conversation: BarConversation
  /** An unlocked talk not heard yet helps the player right now. */
  readonly relevant: boolean
  /** The talk offered now was not heard yet. */
  readonly unheard: boolean
  /** Talks heard, out of the talks unlocked so far. */
  readonly heardCount: number
  readonly unlockedCount: number
}

/** Resolve a talk in this context. */
export function resolveTalk(talk: BarTalk, ctx: BarContext): BarConversation {
  return typeof talk.conversation === 'function'
    ? talk.conversation(ctx)
    : talk.conversation
}

/**
 * Seat of a patron: which talk they offer now and how far the player got.
 *
 * @returns `null` when no talk of the patron is unlocked yet.
 */
export function seatOf(
  patron: BarPatron,
  ctx: BarContext,
  heard: Readonly<Record<string, boolean>>,
): BarSeat | null {
  const unlocked = patron.talks
    .filter(talk => talk.isUnlocked?.(ctx) ?? true)
    .map(talk => ({
      talk,
      conversation: resolveTalk(talk, ctx),
    }))
  if (!unlocked.length)
    return null
  const fresh = unlocked.filter(u => !heard[u.conversation.id])
  const current = fresh[0] ?? unlocked[unlocked.length - 1]
  return {
    patron,
    conversation: current.conversation,
    relevant: fresh.some(u => u.talk.isRelevant?.(ctx) ?? false),
    unheard: fresh.length > 0,
    heardCount: unlocked.length - fresh.length,
    unlockedCount: unlocked.length,
  }
}

/**
 * Patrons sitting at a village bar, the most useful first: unheard tips, then
 * other unheard talks, then the rest, each group in data order.
 *
 * @param patrons - Every patron.
 * @param ctx - Player progress.
 * @param heard - Conversations already finished.
 */
export function seatPatrons(
  patrons: readonly BarPatron[],
  ctx: BarContext,
  heard: Readonly<Record<string, boolean>>,
): BarSeat[] {
  const rank = (seat: BarSeat) => seat.unheard
    ? seat.relevant ? 0 : 1
    : 2
  return patrons
    .filter(p => (p.villages === 'all' || p.villages.includes(ctx.villageId)) && (p.isPresent?.(ctx) ?? true))
    .map(patron => seatOf(patron, ctx, heard))
    .filter((seat): seat is BarSeat => !!seat)
    .map((seat, index) => ({ seat, index }))
    .sort((a, b) => rank(a.seat) - rank(b.seat) || a.index - b.index)
    .map(({ seat }) => seat)
}

/**
 * Gossips told at a bar now: the bar's own, the shared ones, and those of the
 * kings already beaten.
 */
export function gossipsAt(
  gossips: readonly BarGossip[],
  villageId: VillageZoneId,
  isKingDefeated: (zoneId: SavageZoneId) => boolean,
): BarGossip[] {
  return gossips.filter(g =>
    (g.villages === 'all' || g.villages.includes(villageId))
    && (!g.kingZone || isKingDefeated(g.kingZone)),
  )
}

/** Outcome of a round: the gossip told, or `null` when the bar has none left. */
export interface BarRoundResult {
  readonly gossip: BarGossip | null
}

/**
 * Village bars: who sits there, which talks the player already heard, the
 * rounds and the drunkenness they cause.
 */
export const useBarStore = defineStore('bar', () => {
  /** Conversation ids the player listened to until the end. */
  const heard = ref<Record<string, boolean>>({})
  /** Gossips already bought with a round. */
  const gossipHeard = ref<Record<string, boolean>>({})
  /** Time at which the player sobers up (epoch ms), 0 when sober. */
  const drunkUntil = ref(0)
  const now = ref(new Date())
  useIntervalFn(() => {
    now.value = new Date()
  }, 1000)

  const game = useGameStore()

  const dex = useShlagedexStore()
  const wildLevel = useWildLevelStore()
  const player = usePlayerStore()
  const progress = useZoneProgressStore()
  const multiExp = useMultiExpStore()
  const { accessibleZones } = useZoneAccess(toRef(dex, 'highestLevel'))

  /** A king the player may challenge now and has not beaten yet. */
  const pendingKing = computed(() => accessibleZones.value.some(z =>
    z.type === 'sauvage'
    && (z as SavageZone).hasKing !== false
    && progress.canFightKing(z.id)
    && !progress.isKingDefeated(z.id),
  ))

  /** Player progress, as the patrons of a village see it. */
  function context(villageId: VillageZoneId): BarContext {
    const arena = getArenaByZoneId(villageId)
    return {
      villageId,
      highestLevel: dex.highestLevel,
      highestWildLevel: wildLevel.highestWildLevel,
      hasBadge: id => player.hasBadge(id),
      isKingDefeated: (id: SavageZoneId) => progress.isKingDefeated(id),
      arenaAvailableHere: !!arena
        && !progress.isArenaCompleted(villageId)
        && (!arena.requiredBadgeId || player.hasBadge(arena.requiredBadgeId)),
      pendingKing: pendingKing.value,
      multiExpUnlocked: multiExp.unlocked,
      reachableDexPercent: dex.potentialCompletionPercent,
    }
  }

  /** Patrons sitting at the bar of a village, the most useful first. */
  function seats(villageId: VillageZoneId): BarSeat[] {
    return seatPatrons(barPatrons, context(villageId), heard.value)
  }

  /** Number of talks the player has not heard yet at a village bar. */
  function unheardCount(villageId: VillageZoneId): number {
    return seats(villageId).filter(s => s.unheard).length
  }

  /** Remember that a conversation was listened to until the end. */
  function markHeard(conversationId: string) {
    heard.value[conversationId] = true
  }

  /** Price of a round, growing with the player's progress. */
  const roundPrice = computed(() => priceOfRound(wildLevel.highestWildLevel))
  const canAffordRound = computed(() => game.shlagidolar >= roundPrice.value)

  /** Drunk level, from sober (0) to drunk (3). */
  const drunkLevel = computed(() => drunkLevelAt(drunkUntil.value, now.value.getTime()))
  /** Seconds left before sobering up. */
  const drunkSecondsLeft = computed(() => Math.max(0, Math.ceil((drunkUntil.value - now.value.getTime()) / 1000)))

  /** Gossips told at the bar of a village. */
  function gossips(villageId: VillageZoneId): BarGossip[] {
    return gossipsAt(barGossips, villageId, id => progress.isKingDefeated(id))
  }

  /** How many of a bar's gossips the player heard. */
  function gossipProgress(villageId: VillageZoneId) {
    const list = gossips(villageId)
    return { heard: list.filter(g => gossipHeard.value[g.id]).length, total: list.length }
  }

  /**
   * Pay a round: the player drinks one more glass and hears a gossip not
   * heard yet, drawn at random.
   *
   * @returns The result, or `null` when the player cannot pay.
   */
  function buyRound(villageId: VillageZoneId): BarRoundResult | null {
    if (!canAffordRound.value)
      return null
    game.addShlagidolar(-roundPrice.value)
    drunkUntil.value = addDrink(drunkUntil.value, Date.now())
    now.value = new Date()

    const list = gossips(villageId)
    const id = pickGossip(list.map(g => g.id), gossipHeard.value)
    const gossip = list.find(g => g.id === id) ?? null
    if (gossip)
      gossipHeard.value[gossip.id] = true
    notifyAchievement({ type: 'bar-round' })
    if (barGossips.every(g => gossipHeard.value[g.id]))
      notifyAchievement({ type: 'bar-all-gossips' })
    return { gossip }
  }

  /** A strong coffee: the player sobers up at once. */
  function soberUp() {
    if (!drunkUntil.value)
      return
    drunkUntil.value = 0
    toast(i18n.global.t('stores.bar.soberUp'))
  }

  function reset() {
    heard.value = {}
    gossipHeard.value = {}
    drunkUntil.value = 0
  }

  return {
    heard,
    gossipHeard,
    drunkUntil,
    context,
    seats,
    unheardCount,
    markHeard,
    roundPrice,
    canAffordRound,
    drunkLevel,
    drunkSecondsLeft,
    gossips,
    gossipProgress,
    buyRound,
    soberUp,
    reset,
  }
}, {
  persist: {
    pick: ['heard', 'gossipHeard', 'drunkUntil'],
  },
})
