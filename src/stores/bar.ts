import type { BarContext, BarConversation, BarPatron } from '~/type/bar'
import type { SavageZone, SavageZoneId, VillageZoneId } from '~/type/zone'
import { defineStore } from 'pinia'
import { getArenaByZoneId } from '~/data/arenas'
import { barPatrons } from '~/data/bar/patrons'

/** A patron sitting at a bar now, with the talk they would have. */
export interface BarSeat {
  readonly patron: BarPatron
  readonly conversation: BarConversation
  /** The talk helps the player right now. */
  readonly relevant: boolean
  /** The player has not finished this talk yet. */
  readonly unheard: boolean
}

/** Resolve the talk a patron would have in this context. */
export function resolveConversation(patron: BarPatron, ctx: BarContext): BarConversation {
  return typeof patron.conversation === 'function'
    ? patron.conversation(ctx)
    : patron.conversation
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
    .map((patron) => {
      const conversation = resolveConversation(patron, ctx)
      return {
        patron,
        conversation,
        relevant: patron.isRelevant?.(ctx) ?? false,
        unheard: !heard[conversation.id],
      }
    })
    .map((seat, index) => ({ seat, index }))
    .sort((a, b) => rank(a.seat) - rank(b.seat) || a.index - b.index)
    .map(({ seat }) => seat)
}

/**
 * Village bars: who sits there, and which talks the player already heard.
 */
export const useBarStore = defineStore('bar', () => {
  /** Conversation ids the player listened to until the end. */
  const heard = ref<Record<string, boolean>>({})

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

  function reset() {
    heard.value = {}
  }

  return {
    heard,
    context,
    seats,
    unheardCount,
    markHeard,
    reset,
  }
}, {
  persist: {
    pick: ['heard'],
  },
})
