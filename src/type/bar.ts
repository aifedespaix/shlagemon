import type { Character } from './character'
import type { SavageZoneId, VillageZoneId } from './zone'

/**
 * One line said at the bar. `text` is an i18n key.
 * `speaker` defaults to the patron the player is talking to.
 */
export interface BarLine {
  readonly text: string
  /** Values interpolated in the text, e.g. a game constant. */
  readonly params?: Readonly<Record<string, string | number>>
  readonly speaker?: Character
}

/** Answer the player can give at the end of a conversation. */
export interface BarChoice {
  /** i18n key of the button label. */
  readonly label: string
  /**
   * i18n key of the sentence the player says once the choice is picked,
   * written in the first person. Falls back to `label` when absent.
   */
  readonly say?: string
  /** Lines said after this answer. */
  readonly reply: readonly BarLine[]
}

/** A full talk with a patron. */
export interface BarConversation {
  /**
   * Stable identifier: the conversation counts as heard once finished.
   * Give a new id to a variant so it is flagged as new again.
   */
  readonly id: string
  readonly lines: readonly BarLine[]
  readonly choices?: readonly BarChoice[]
}

/** What a patron may know about the player to adapt their talk. */
export interface BarContext {
  /** Village whose bar is open. */
  readonly villageId: VillageZoneId
  /** Highest level reached by one of the player's Shlagémons. */
  readonly highestLevel: number
  /** Level cap of the highest wild zone unlocked: also the wild rarity cap. */
  readonly highestWildLevel: number
  readonly hasBadge: (arenaId: string) => boolean
  readonly isKingDefeated: (zoneId: SavageZoneId) => boolean
  /** This village has an arena the player can enter and has not beaten yet. */
  readonly arenaAvailableHere: boolean
  /** A king the player can challenge right now but has not beaten yet. */
  readonly pendingKing: boolean
  readonly multiExpUnlocked: boolean
  /** Clito Land est débloqué : le fichier Oignon dort alors dans la corbeille de tous les PC. */
  readonly clitolandUnlocked: boolean
  /** Share of the reachable species already captured, in percent. */
  readonly reachableDexPercent: number
  /** Appeaux déjà gagnés (énigme de Zemmerde). */
  readonly appeauTier?: number
}

/**
 * Someone sitting at a village bar.
 *
 * Regulars hold the useful tips; zone kings come to drown their defeat in the
 * bar of the first village after their zone.
 */
export interface BarPatron {
  readonly id: string
  readonly character: Character
  /** i18n key of the one-liner shown under the patron's name. */
  readonly teaser: string
  /** Villages whose bar this patron hangs out in. */
  readonly villages: readonly VillageZoneId[] | 'all'
  /** Whether the patron is at the bar now. Defaults to always. */
  readonly isPresent?: (ctx: BarContext) => boolean
  /**
   * The patron's talks, heard one after the other: each visit offers the
   * first unlocked talk not heard yet, so the character opens up over time.
   */
  readonly talks: readonly BarTalk[]
}

/** One talk of a patron. */
export interface BarTalk {
  /** The talk, possibly adapted to the player's progress. */
  readonly conversation: BarConversation | ((ctx: BarContext) => BarConversation)
  /** Whether the talk is available yet. Defaults to always. */
  readonly isUnlocked?: (ctx: BarContext) => boolean
  /** Whether the talk helps the player right now: the patron gets a tip badge. */
  readonly isRelevant?: (ctx: BarContext) => boolean
  /**
   * Every version `conversation` can return, when it is a function: a
   * version received earlier stays readable in the chat history.
   */
  readonly variants?: readonly BarConversation[]
}

/**
 * Gossip told when the player buys a round. Bought gossips are drawn at random
 * among the unheard ones of the bar.
 */
export interface BarGossip {
  readonly id: string
  /** Lines of the gossip; the first speaker is the one shown on the card. */
  readonly lines: readonly (BarLine & { readonly speaker: Character })[]
  /** Villages whose bar tells it. */
  readonly villages: readonly VillageZoneId[] | 'all'
  /** Only told once this zone's king is beaten (the king tells it). */
  readonly kingZone?: SavageZoneId
}
