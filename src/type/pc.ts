import type { PcVirusId } from '~/data/pc/viruses'
import type { BarContext } from '~/type/bar'
import type { Character } from '~/type/character'

/** Shlagidolars joined to a mail, to collect once. */
export interface PcMailAttachment {
  /** i18n key of the attachment's file name. */
  readonly label: string
  /** Amount granted, computed when the player collects it. */
  readonly amount: (ctx: BarContext) => number
}

/** A mail of the cybercafé's mailbox. */
export interface PcMail {
  readonly id: string
  /** Character shown as the sender (avatar, default name). */
  readonly from: Character
  /** i18n key of a sender name that differs from the character's. */
  readonly fromName?: string
  /** Fake address shown next to the sender. */
  readonly address: string
  /** i18n key of the subject. */
  readonly subject: string
  /** i18n keys of the paragraphs. */
  readonly body: readonly string[]
  /** Spam lands in the spam folder. */
  readonly spam?: boolean
  /** Virus caught by opening the trapped attachment. */
  readonly bait?: PcVirusId
  /** Whether the mail has arrived. */
  readonly isUnlocked: (ctx: BarContext) => boolean
  readonly attachment?: PcMailAttachment
}

/** A post of the X network, written once its author has a reason to. */
export interface PcPost {
  readonly id: string
  readonly author: Character
  /** Handle shown after the name, without the `@`. */
  readonly handle: string
  /** i18n key of the text. */
  readonly text: string
  /** Fake counters, for the look of a viral post. */
  readonly likes: number
  readonly reposts: number
  /** Whether the post has been published. */
  readonly isUnlocked: (ctx: BarContext) => boolean
}

/** A trend of the X network: a hint that opens a Shlagipédia article. */
export interface PcTrend {
  readonly id: string
  /** Hashtag shown, without the `#`. */
  readonly tag: string
  /** i18n key of the line under the hashtag. */
  readonly hint: string
  /** Article opened by the trend. */
  readonly article: PcArticleId
  /** Whether the trend concerns the player now. */
  readonly isActive: (ctx: BarContext) => boolean
}

/** Articles of the Shlagipédia. */
export const PC_ARTICLE_IDS = [
  'capture',
  'rarity',
  'kings',
  'multiExp',
  'dex',
  'battle',
  'breeding',
  'cybercafe',
  'etron',
] as const
export type PcArticleId = typeof PC_ARTICLE_IDS[number]

/** A Shlagipédia article, disputed by a character in its banner. */
export interface PcArticle {
  readonly id: PcArticleId
  /** i18n key of the title. */
  readonly title: string
  /** Character who disputes the article in the banner. */
  readonly disputedBy: Character
  /** i18n key of the banner. */
  readonly banner: string
  /** i18n keys of the paragraphs. */
  readonly paragraphs: readonly string[]
  /** Values quoted by the paragraphs. */
  readonly params?: Readonly<Record<string, string | number>>
}
