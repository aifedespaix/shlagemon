import type { BarContext, BarConversation, BarGossip, BarPatron } from '~/type/bar'
import type { PcMail, PcPost, PcTrend } from '~/type/pc'
import type { SavageZone, SavageZoneId, VillageZoneId } from '~/type/zone'
import type { ChatAnswer, ChatMessage, RoundEntry } from '~/utils/pcChat'
import { defineStore } from 'pinia'
import { getArenaByZoneId } from '~/data/arenas'
import { barGossips } from '~/data/bar/gossips'
import { barPatrons } from '~/data/bar/patrons'
import { balkanusse } from '~/data/bar/regulars'
import { pcMails } from '~/data/pc/mails'
import { pcPosts, pcTrends, TOUITERE_TRENDS_SHOWN } from '~/data/pc/touitere'
import { notifyAchievement } from '~/stores/achievements'
import { addDrink, drunkIntensity as drunkIntensityAt, drunkLevel as drunkLevelAt, pickGossip, clubDrinkPrice as priceOfClubDrink, roundPrice as priceOfRound } from '~/utils/barRound'
import { RENAMED_IDS, renameLegacyKeys } from '~/utils/legacyKeys'
import {
  asideMessages,
  groupMessages as buildGroupMessages,
  conversationAsides,
  conversationMessages,
  deliveredConversations,
  indexConversations,
  pendingConversation,
  resolveTalk,
  talksToDeliver,
} from '~/utils/pcChat'

/** Village used for the context when the player is not in a village. */
const DEFAULT_VILLAGE: VillageZoneId = 'village-veaux-du-gland'
/** Rounds kept in the group chat history. */
const MAX_ROUNDS = 200

/** A contact of Shlag Messenger: a regular, or a king beaten earlier. */
export interface PcContact {
  readonly patron: BarPatron
  /** Conversation the player has not finished, if the contact wrote one. */
  readonly pendingId?: string
  /** The pending conversation helps the player right now. */
  readonly relevant: boolean
  /** Time of the contact's latest message (epoch ms). */
  readonly lastAt: number
  /** Asides the contact sent that the player has not read yet. */
  readonly freshAsides: boolean
}

/** An aside: what someone added to another contact's conversation. */
interface PcAside {
  /** Conversation the aside comes from. */
  readonly conversationId: string
  /** Contact whose conversation it is. */
  readonly about: BarPatron
  readonly lines: ReturnType<typeof conversationAsides>
  /** When it reached the player (epoch ms). */
  readonly at: number
}

/**
 * Gossips told at a counter: the village's own, the shared ones, and those of
 * the kings already beaten.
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

/** Outcome of a round: the gossip told, or `null` when none was left. */
export interface BarRoundResult {
  readonly gossip: BarGossip | null
}

/**
 * The village cybercafés: the PC's messages and mails, which arrive as the
 * player progresses, the drinks ordered at the counter and the drunkenness
 * they cause. Every cybercafé shares the same account.
 */
export const useBarStore = defineStore('bar', () => {
  /** Conversation ids the player read until the end. */
  const heard = ref<Record<string, boolean>>({})
  /** Conversation ids mapped to the time they arrived. */
  const delivered = ref<Record<string, number>>({})
  /** Replies the player sent, by conversation id. */
  const answers = ref<Record<string, ChatAnswer>>({})
  /** Rounds paid at the counter, oldest first. */
  const rounds = ref<RoundEntry[]>([])
  /** Last time the player read the counter's group chat. */
  const groupReadAt = ref(0)
  /** Mail ids mapped to the time they arrived. */
  const mails = ref<Record<string, number>>({})
  const mailRead = ref<Record<string, boolean>>({})
  const mailClaimed = ref<Record<string, boolean>>({})
  /** Conversation ids whose asides reached the player, with the time. */
  const asides = ref<Record<string, number>>({})
  /** Last time the player read their asides, by speaker id. */
  const asidesReadAt = ref<Record<string, number>>({})
  /** Post ids of the X network mapped to the time they were published. */
  const posts = ref<Record<string, number>>({})
  /** Posts the player liked. */
  const postLiked = ref<Record<string, boolean>>({})
  /** Last time the player opened the X network. */
  const touitereSeenAt = ref(0)
  /** Time at which the player sobers up (epoch ms), 0 when sober. */
  const drunkUntil = ref(0)
  /** Durée d'ivresse au dernier verre (ms), pour montrer ce qu'il reste à passer. */
  const drunkTotalMs = ref(0)
  const drunkTotalSeconds = computed(() => Math.ceil(drunkTotalMs.value / 1000))
  const now = ref(new Date())
  useIntervalFn(() => {
    now.value = new Date()
  }, 1000)

  const game = useGameStore()
  const zone = useZoneStore()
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

  /** Player progress, as seen from a village. */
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
      clitolandUnlocked: accessibleZones.value.some(z => z.id === 'village-clitoland'),
      reachableDexPercent: dex.potentialCompletionPercent,
      appeauTier: useAppeauStore().tier,
    }
  }

  /** Progress as seen from the current village, or a default one. */
  const currentContext = computed(() => context(
    zone.current.type === 'village' && zone.current.id !== 'laboratory'
      ? zone.current.id as VillageZoneId
      : DEFAULT_VILLAGE,
  ))

  const conversations = indexConversations(barPatrons)

  /** Conversations and mails that should arrive now. */
  const arrivals = computed(() => {
    const ctx = currentContext.value
    return {
      talks: barPatrons.flatMap(p => talksToDeliver(p, ctx, delivered.value, heard.value)),
      mails: pcMails.filter(m => !mails.value[m.id] && m.isUnlocked(ctx)).map(m => m.id),
      posts: pcPosts.filter(p => !posts.value[p.id] && p.isUnlocked(ctx)).map(p => p.id),
    }
  })

  // Stamp what arrives with the time it arrived: the history tells the game.
  watch(arrivals, ({ talks, mails: mailIds, posts: postIds }) => {
    const at = Date.now()
    for (const id of postIds)
      posts.value[id] = at
    for (const id of talks)
      delivered.value[id] = at
    for (const id of mailIds)
      mails.value[id] = at
  }, { immediate: true })

  /** Asides that reached the player, by the id of the character who wrote them. */
  const asidesBySpeaker = computed(() => {
    const out = new Map<string, PcAside[]>()
    for (const [conversationId, at] of Object.entries(asides.value)) {
      const entry = conversations.get(conversationId)
      if (!entry)
        continue
      const lines = conversationAsides(entry.conversation, entry.patron.character, answers.value[conversationId])
      const speaker = lines[0]?.speaker
      if (!speaker)
        continue
      out.set(speaker.id, [
        ...(out.get(speaker.id) ?? []),
        {
          conversationId,
          about: entry.patron,
          lines,
          at,
        },
      ])
    }
    return out
  })

  function asidesOf(patron: BarPatron): PcAside[] {
    return asidesBySpeaker.value.get(patron.character.id) ?? []
  }

  /** Send a conversation's asides, once, when the player finished it. */
  function stampAside(conversationId: string, at = Date.now()) {
    const entry = conversations.get(conversationId)
    if (!entry || asides.value[conversationId])
      return
    if (conversationAsides(entry.conversation, entry.patron.character, answers.value[conversationId]).length)
      asides.value[conversationId] = at
  }

  // Older saves heard conversations before asides existed: send theirs at
  // the time the conversation arrived (also runs once the save is loaded).
  watch(() => Object.keys(heard.value).length, () => {
    for (const id of Object.keys(heard.value))
      stampAside(id, delivered.value[id] || Date.now())
  }, { immediate: true })

  /** Contacts who wrote to the player, the latest first. */
  const contacts = computed<PcContact[]>(() => {
    const ctx = currentContext.value
    return barPatrons
      .map((patron) => {
        const list = deliveredConversations(patron, delivered.value)
        const mine = asidesOf(patron)
        if (!list.length && !mine.length)
          return null
        const pendingId = pendingConversation(patron, delivered.value, heard.value)
        const pendingTalk = pendingId
          ? patron.talks.find(t => resolveTalk(t, ctx).id === pendingId)
          : undefined
        const last = list.at(-1)
        const answer = last ? answers.value[last.conversation.id] : undefined
        return {
          patron,
          ...(pendingId
            ? { pendingId }
            : {}),
          relevant: !!pendingTalk?.isRelevant?.(ctx),
          lastAt: Math.max(last?.at ?? 0, answer?.at ?? 0, ...mine.map(a => a.at)),
          freshAsides: mine.some(a => a.at > (asidesReadAt.value[patron.character.id] ?? 0)),
        }
      })
      .filter((c): c is PcContact => !!c)
      .sort((a, b) => b.lastAt - a.lastAt)
  })

  /** Bubbles of the chat with a contact, oldest first. */
  function thread(patronId: string): ChatMessage[] {
    const patron = barPatrons.find(p => p.id === patronId)
    if (!patron)
      return []
    const own = deliveredConversations(patron, delivered.value).flatMap(({ conversation, at }) =>
      conversationMessages(conversation, patron.character, at, answers.value[conversation.id]))
    const notes = asidesOf(patron).flatMap(aside =>
      asideMessages(aside.conversationId, aside.about.character, aside.lines, aside.at, 'stores.bar.asideAbout'))
    // A stable sort keeps each conversation's bubbles in order.
    return [
      ...own,
      ...notes,
    ].sort((a, b) => a.at - b.at)
  }

  /** Contact who whispers about a conversation, if anyone does. */
  function asideSpeaker(conversationId: string): BarPatron | undefined {
    const entry = conversations.get(conversationId)
    if (!entry)
      return undefined
    const speaker = conversationAsides(entry.conversation, entry.patron.character, answers.value[conversationId])[0]?.speaker
    return speaker && barPatrons.find(p => p.character.id === speaker.id)
  }

  /** Remember that the player read a contact's asides. */
  function markAsidesRead(patronId: string) {
    const patron = barPatrons.find(p => p.id === patronId)
    if (patron && asidesOf(patron).length)
      asidesReadAt.value[patron.character.id] = Date.now()
  }

  /** A conversation by id. */
  function conversation(id: string): BarConversation | undefined {
    return conversations.get(id)?.conversation
  }

  /** Send a reply to a conversation. */
  function answer(conversationId: string, choice: number) {
    if (answers.value[conversationId])
      return
    answers.value[conversationId] = {
      choice,
      at: Date.now(),
    }
  }

  /** Remember that a conversation was read until the end. */
  function markHeard(conversationId: string) {
    heard.value[conversationId] = true
    stampAside(conversationId)
  }

  /** Gossips told at the counter of a village. */
  function gossips(villageId: VillageZoneId): BarGossip[] {
    return gossipsAt(barGossips, villageId, id => progress.isKingDefeated(id))
  }

  /** Gossips the player already heard, by id. */
  const gossipHeard = computed(() => Object.fromEntries(
    rounds.value.filter(r => r.gossip).map(r => [r.gossip as string, true]),
  ) as Record<string, boolean>)

  /** How many of a counter's gossips the player heard. */
  function gossipProgress(villageId: VillageZoneId) {
    const list = gossips(villageId)
    return { heard: list.filter(g => gossipHeard.value[g.id]).length, total: list.length }
  }

  /** Bubbles of the counter's group chat, oldest first. */
  const groupMessages = computed(() => buildGroupMessages(
    rounds.value,
    barGossips,
    balkanusse,
    'stores.bar.allHeard',
    'stores.bar.round',
  ))
  const groupUnread = computed(() => rounds.value.filter(r => r.at > groupReadAt.value).length)

  function markGroupRead() {
    groupReadAt.value = Date.now()
  }

  /** Mails received, the latest first. */
  const inbox = computed<{ mail: PcMail, at: number }[]>(() => pcMails
    .filter(m => mails.value[m.id])
    .map(mail => ({ mail, at: mails.value[mail.id] }))
    .sort((a, b) => b.at - a.at))

  const unreadMails = computed(() => inbox.value.filter(m => !m.mail.spam && !mailRead.value[m.mail.id]).length)

  function markMailRead(id: string) {
    mailRead.value[id] = true
  }

  /** Amount of a mail's attachment for the player now. */
  function attachmentAmount(mail: PcMail): number {
    return mail.attachment?.amount(currentContext.value) ?? 0
  }

  /**
   * Collect the Shlagidolars attached to a mail, once.
   *
   * @returns The amount collected, 0 when there was nothing to collect.
   */
  function claimAttachment(id: string): number {
    const mail = pcMails.find(m => m.id === id)
    if (!mail?.attachment || mailClaimed.value[id] || !mails.value[id])
      return 0
    const amount = attachmentAmount(mail)
    mailClaimed.value[id] = true
    game.addShlagidolar(amount, { source: 'bar' })
    return amount
  }

  /** Posts of the X network, the latest first. */
  const feed = computed<{ post: PcPost, at: number }[]>(() => pcPosts
    .filter(p => posts.value[p.id])
    .map(post => ({ post, at: posts.value[post.id] }))
    .sort((a, b) => b.at - a.at))

  /** Posts published since the player last opened the X network. */
  const unreadPosts = computed(() => feed.value.filter(p => p.at > touitereSeenAt.value).length)

  function markTouitereSeen() {
    touitereSeenAt.value = Date.now()
  }

  function toggleLike(id: string) {
    postLiked.value[id] = !postLiked.value[id]
  }

  /** Trends that concern the player now, the most useful first. */
  const trends = computed<PcTrend[]>(() => {
    const ctx = currentContext.value
    return pcTrends.filter(t => t.isActive(ctx)).slice(0, TOUITERE_TRENDS_SHOWN)
  })

  /** Chats waiting for the player: contacts with a new conversation. */
  const unreadChats = computed(() => usePcAppsStore().isOpen('messenger')
    ? contacts.value.filter(c => c.pendingId || c.freshAsides).length
    : 0)
  /** Everything new on the PC, for the badge on the cybercafé. */
  const unreadCount = computed(() => unreadChats.value + unreadMails.value)

  /** Price of a round, growing with the player's progress. */
  const roundPrice = computed(() => priceOfRound(wildLevel.highestWildLevel))
  const canAffordRound = computed(() => game.shlagidolar >= roundPrice.value)
  /** A glass at the night club costs far less than a round at the bar. */
  const clubDrinkPrice = computed(() => priceOfClubDrink(wildLevel.highestWildLevel))
  const canAffordClubDrink = computed(() => game.shlagidolar >= clubDrinkPrice.value)

  /** Drunk level, from sober (0) to drunk (3). */
  const drunkLevel = computed(() => drunkLevelAt(drunkUntil.value, now.value.getTime()))
  /** Seconds left before sobering up. */
  /** Smooth drunkenness, from sober (0) to plastered (1). */
  const drunkIntensity = computed(() => drunkIntensityAt(drunkUntil.value, now.value.getTime()))
  const drunkSecondsLeft = computed(() => Math.max(0, Math.ceil((drunkUntil.value - now.value.getTime()) / 1000)))

  /**
   * Un verre pris hors du comptoir (boîte de nuit) : même prix et même ivresse
   * qu'une tournée, sans ragot.
   *
   * @returns `false` quand le joueur ne peut pas payer.
   */
  function takeDrink(): boolean {
    if (!canAffordClubDrink.value)
      return false
    game.addShlagidolar(-clubDrinkPrice.value, { source: 'nightclub' })
    const at = Date.now()
    now.value = new Date(at)
    drunkUntil.value = addDrink(drunkUntil.value, at)
    drunkTotalMs.value = drunkUntil.value - at
    notifyAchievement({ type: 'tally', key: 'clubdrink' })
    return true
  }

  /**
   * Order a round at the counter: the player drinks one more glass and a
   * gossip not heard yet, drawn at random, lands in the group chat.
   *
   * @returns The result, or `null` when the player cannot pay.
   */
  function buyRound(villageId: VillageZoneId): BarRoundResult | null {
    if (!canAffordRound.value)
      return null
    game.addShlagidolar(-roundPrice.value, { source: 'bar' })
    const drinkAt = Date.now()
    drunkUntil.value = addDrink(drunkUntil.value, drinkAt)
    drunkTotalMs.value = drunkUntil.value - drinkAt
    now.value = new Date()

    const list = gossips(villageId)
    const id = pickGossip(list.map(g => g.id), gossipHeard.value)
    const gossip = list.find(g => g.id === id) ?? null
    rounds.value = [
      ...rounds.value,
      {
        at: Date.now(),
        gossip: gossip?.id ?? null,
      },
    ].slice(-MAX_ROUNDS)
    notifyAchievement({ type: 'bar-round' })
    if (barGossips.every(g => gossipHeard.value[g.id]))
      notifyAchievement({ type: 'bar-all-gossips' })
    return { gossip }
  }

  function reset() {
    heard.value = {}
    delivered.value = {}
    answers.value = {}
    rounds.value = []
    groupReadAt.value = 0
    mails.value = {}
    mailRead.value = {}
    mailClaimed.value = {}
    asides.value = {}
    asidesReadAt.value = {}
    posts.value = {}
    postLiked.value = {}
    touitereSeenAt.value = 0
    drunkUntil.value = 0
    drunkTotalMs.value = 0
  }

  return {
    heard,
    delivered,
    answers,
    rounds,
    groupReadAt,
    mails,
    mailRead,
    mailClaimed,
    asides,
    asidesReadAt,
    markAsidesRead,
    asideSpeaker,
    posts,
    postLiked,
    touitereSeenAt,
    drunkUntil,
    drunkTotalMs,
    drunkTotalSeconds,
    context,
    currentContext,
    feed,
    unreadPosts,
    markTouitereSeen,
    toggleLike,
    trends,
    contacts,
    thread,
    conversation,
    answer,
    markHeard,
    gossips,
    gossipHeard,
    gossipProgress,
    groupMessages,
    groupUnread,
    markGroupRead,
    inbox,
    unreadMails,
    markMailRead,
    attachmentAmount,
    claimAttachment,
    unreadChats,
    unreadCount,
    roundPrice,
    canAffordRound,
    clubDrinkPrice,
    canAffordClubDrink,
    drunkLevel,
    drunkIntensity,
    drunkSecondsLeft,
    buyRound,
    takeDrink,
    reset,
  }
}, {
  persist: {
    pick: [
      'heard',
      'delivered',
      'answers',
      'rounds',
      'groupReadAt',
      'mails',
      'mailRead',
      'mailClaimed',
      'asides',
      'asidesReadAt',
      'posts',
      'postLiked',
      'touitereSeenAt',
      'drunkUntil',
      'drunkTotalMs',
    ],
    afterHydrate(ctx) {
      const store = ctx.store as ReturnType<typeof useBarStore>
      store.heard = renameLegacyKeys(store.heard, RENAMED_IDS)
      store.delivered = renameLegacyKeys(store.delivered, RENAMED_IDS)
      store.answers = renameLegacyKeys(store.answers, RENAMED_IDS)
      store.asides = renameLegacyKeys(store.asides, RENAMED_IDS)
      store.asidesReadAt = renameLegacyKeys(store.asidesReadAt, RENAMED_IDS)
    },
  },
})
