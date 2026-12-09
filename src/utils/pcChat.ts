import type { BarContext, BarConversation, BarGossip, BarLine, BarPatron, BarTalk } from '~/type/bar'
import type { Character } from '~/type/character'

/** Conversation ids mapped to the time they reached the player (epoch ms). */
export type Stamps = Readonly<Record<string, number>>

/** Reply the player picked in a conversation. */
export interface ChatAnswer {
  /** Index of the choice in the conversation. */
  readonly choice: number
  /** When the player sent it (epoch ms). */
  readonly at: number
}

/** A round the player paid at the cybercafé counter. */
export interface RoundEntry {
  readonly at: number
  /** Gossip told in the group chat, `null` when none was left. */
  readonly gossip: string | null
}

/** One bubble of a chat. */
export interface ChatMessage {
  /** Stable key, for lists. */
  readonly key: string
  /** Who sent it: the contact, the player, someone else, or the system. */
  readonly kind: 'contact' | 'player' | 'other' | 'system'
  /** Character speaking, for `contact` and `other` messages. */
  readonly speaker?: Character
  /** i18n key of the text. */
  readonly text: string
  readonly params?: Readonly<Record<string, string | number>>
  /** When it was sent (epoch ms). */
  readonly at: number
}

/** Resolve a talk in a context. */
export function resolveTalk(talk: BarTalk, ctx: BarContext): BarConversation {
  return typeof talk.conversation === 'function'
    ? talk.conversation(ctx)
    : talk.conversation
}

/** Every version of a talk, whatever the player's progress. */
function talkVersions(talk: BarTalk): readonly BarConversation[] {
  if (typeof talk.conversation !== 'function')
    return [talk.conversation]
  return talk.variants ?? []
}

/** Every conversation of every patron, by id, with the patron who has it. */
export function indexConversations(patrons: readonly BarPatron[]) {
  const index = new Map<string, { patron: BarPatron, conversation: BarConversation }>()
  for (const patron of patrons) {
    for (const talk of patron.talks) {
      for (const conversation of talkVersions(talk))
        index.set(conversation.id, { patron, conversation })
    }
  }
  return index
}

/**
 * Conversations a contact sends now. A contact writes their talks one after
 * the other: the next unlocked talk arrives once the previous one is over.
 * A talk heard before it was ever delivered (an older save) is delivered at
 * once, already read, and the walk goes on.
 *
 * @returns Conversation ids to deliver, in order.
 */
export function talksToDeliver(
  patron: BarPatron,
  ctx: BarContext,
  delivered: Stamps,
  heard: Readonly<Record<string, boolean>>,
): string[] {
  if (!(patron.isPresent?.(ctx) ?? true))
    return []
  const out: string[] = []
  for (const talk of patron.talks) {
    if (!(talk.isUnlocked?.(ctx) ?? true))
      break
    const { id } = resolveTalk(talk, ctx)
    if (!delivered[id])
      out.push(id)
    if (!heard[id])
      break
  }
  return out
}

/** The conversation of a contact the player has not finished yet, if any. */
export function pendingConversation(
  patron: BarPatron,
  delivered: Stamps,
  heard: Readonly<Record<string, boolean>>,
): string | undefined {
  const ids = patron.talks.flatMap(talk => talkVersions(talk).map(c => c.id))
  return ids.find(id => delivered[id] && !heard[id])
}

/** Bubbles of some lines, said by `contact` unless a line names someone else. */
function lineMessages(
  lines: readonly BarLine[],
  contact: Character,
  at: number,
  keyPrefix: string,
): ChatMessage[] {
  return lines.map((line, index) => {
    const speaker = line.speaker ?? contact
    return {
      key: `${keyPrefix}-${index}`,
      kind: speaker.id === contact.id
        ? 'contact'
        : 'other',
      speaker,
      text: line.text,
      ...(line.params
        ? { params: line.params }
        : {}),
      at,
    }
  })
}

/** Lines a contact writes in their own chat: the lines of anyone else are asides. */
function ownLines(lines: readonly BarLine[], contact: Character): BarLine[] {
  return lines.filter(line => !line.speaker || line.speaker.id === contact.id)
}

/**
 * Bubbles of one conversation: the contact's lines, then the player's reply
 * and the contact's answer once the player picked one. Lines said by someone
 * else are left out: see {@link conversationAsides}.
 */
export function conversationMessages(
  conversation: BarConversation,
  contact: Character,
  deliveredAt: number,
  answer?: ChatAnswer,
): ChatMessage[] {
  const messages = lineMessages(ownLines(conversation.lines, contact), contact, deliveredAt, conversation.id)
  const choice = answer ? conversation.choices?.[answer.choice] : undefined
  if (!answer || !choice)
    return messages
  return [
    ...messages,
    {
      key: `${conversation.id}-answer`,
      kind: 'player',
      // The player sends the sentence, not the button's intent.
      text: choice.say ?? choice.label,
      at: answer.at,
    },
    ...lineMessages(ownLines(choice.reply, contact), contact, answer.at, `${conversation.id}-reply`),
  ]
}

/**
 * Lines of a conversation said by someone other than the contact (Balkanaille
 * correcting a regular): they reach the player in that person's own chat,
 * once the conversation is over.
 */
export function conversationAsides(
  conversation: BarConversation,
  contact: Character,
  answer?: ChatAnswer,
): (BarLine & { readonly speaker: Character })[] {
  const choice = answer ? conversation.choices?.[answer.choice] : undefined
  return [
    ...conversation.lines,
    ...(choice?.reply ?? []),
  ]
    .filter((line): line is BarLine & { readonly speaker: Character } => !!line.speaker && line.speaker.id !== contact.id)
}

/**
 * Bubbles of an aside in the chat of the person who says it: a line naming
 * the contact it is about, then the aside itself.
 */
export function asideMessages(
  conversationId: string,
  about: Character,
  lines: readonly (BarLine & { readonly speaker: Character })[],
  at: number,
  introText: string,
): ChatMessage[] {
  const speaker = lines[0]?.speaker
  if (!speaker)
    return []
  return [
    {
      key: `${conversationId}-aside-intro`,
      kind: 'contact',
      speaker,
      text: introText,
      params: { name: about.name },
      at,
    },
    ...lines.map((line, index): ChatMessage => ({
      key: `${conversationId}-aside-${index}`,
      kind: 'contact',
      speaker,
      text: line.text,
      ...(line.params
        ? { params: line.params }
        : {}),
      at,
    })),
  ]
}

/** Conversations a contact delivered, oldest first. */
export function deliveredConversations(
  patron: BarPatron,
  delivered: Stamps,
): { conversation: BarConversation, at: number }[] {
  return patron.talks
    .flatMap(talk => talkVersions(talk))
    .filter(c => delivered[c.id])
    .map(conversation => ({ conversation, at: delivered[conversation.id] }))
    .sort((a, b) => a.at - b.at)
}

/**
 * Bubbles of the counter's group chat: each round paid, then the gossip it
 * brought, or the owner's apology when none was left.
 */
export function groupMessages(
  rounds: readonly RoundEntry[],
  gossips: readonly BarGossip[],
  owner: Character,
  emptyText: string,
  roundText: string,
): ChatMessage[] {
  return rounds.flatMap((round, index) => {
    const gossip = round.gossip
      ? gossips.find(g => g.id === round.gossip)
      : undefined
    const system: ChatMessage = {
      key: `round-${index}`,
      kind: 'system',
      text: roundText,
      at: round.at,
    }
    if (!gossip) {
      return [
        system,
        {
          key: `round-${index}-empty`,
          kind: 'other',
          speaker: owner,
          text: emptyText,
          at: round.at,
        },
      ]
    }
    return [
      system,
      ...gossip.lines.map((line, lineIndex): ChatMessage => ({
        key: `round-${index}-${lineIndex}`,
        kind: 'other',
        speaker: line.speaker,
        text: line.text,
        ...(line.params
          ? { params: line.params }
          : {}),
        at: round.at,
      })),
    ]
  })
}

/** Whether two times fall on the same calendar day, in local time. */
export function sameDay(a: number, b: number): boolean {
  const da = new Date(a)
  const db = new Date(b)
  return da.getFullYear() === db.getFullYear()
    && da.getMonth() === db.getMonth()
    && da.getDate() === db.getDate()
}
