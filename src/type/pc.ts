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
  /** Whether the mail has arrived. */
  readonly isUnlocked: (ctx: BarContext) => boolean
  readonly attachment?: PcMailAttachment
}
