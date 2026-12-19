import type { BarContext } from '~/type/bar'
import type { Character } from '~/type/character'
import type { PcMail, PcMailAttachment } from '~/type/pc'
import { balkanaille, filou } from '~/data/bar/regulars'
import { androuTarte } from '~/data/characters/androu-tarte'
import { donaldTrompe } from '~/data/characters/donald-trompe'
import { etronMuscle } from '~/data/characters/etron-muscle'
import { pascalProute } from '~/data/characters/pascal-proute'
import { siphanus } from '~/data/characters/siphanus'
import { roundPrice } from '~/utils/barRound'

const KEY_ROOT = 'data.pc.mails'

interface MailSpec {
  readonly from: Character
  readonly address: string
  /** Number of paragraphs, `body1`…`bodyN`. */
  readonly paragraphs: number
  readonly isUnlocked: (ctx: BarContext) => boolean
  readonly spam?: boolean
  readonly fromName?: boolean
  /** Attachment worth this many rounds at the player's level. */
  readonly rounds?: number
}

/** A mail whose texts live under `data.pc.mails.<id>`. */
function mail(id: string, spec: MailSpec): PcMail {
  const base = `${KEY_ROOT}.${id}`
  const attachment: PcMailAttachment | undefined = spec.rounds
    ? {
        label: `${base}.attachment`,
        amount: ctx => (spec.rounds ?? 0) * roundPrice(ctx.highestWildLevel),
      }
    : undefined
  return {
    id,
    from: spec.from,
    ...(spec.fromName
      ? { fromName: `${base}.from` }
      : {}),
    address: spec.address,
    subject: `${base}.subject`,
    body: Array.from({ length: spec.paragraphs }, (_, i) => `${base}.body${i + 1}`),
    ...(spec.spam
      ? { spam: true }
      : {}),
    isUnlocked: spec.isUnlocked,
    ...(attachment
      ? { attachment }
      : {}),
  }
}

/** Every mail of the mailbox, in the order they can arrive. */
export const pcMails: readonly PcMail[] = [
  mail('welcome', {
    from: balkanaille,
    address: 'patrick@cyber-balkanaille.li',
    paragraphs: 3,
    isUnlocked: () => true,
    rounds: 1,
  }),
  mail('pascal-plateau', {
    from: pascalProute,
    address: 'direct@c-nul.tv',
    paragraphs: 3,
    isUnlocked: ctx => ctx.isKingDefeated('plaine-kekette'),
    rounds: 2,
  }),
  mail('androu-formation', {
    from: androuTarte,
    address: 'topshlag@matrice-exit.ro',
    paragraphs: 3,
    spam: true,
    isUnlocked: ctx => ctx.isKingDefeated('bois-de-bouffon'),
  }),
  mail('siphanus-exclu', {
    from: siphanus,
    address: 'exclu@siphanus-leaks.tv',
    paragraphs: 3,
    spam: true,
    isUnlocked: ctx => ctx.highestLevel >= 10,
  }),
  mail('filou-costume', {
    from: filou,
    address: 'francois@cabinet-filou.fr',
    paragraphs: 2,
    isUnlocked: ctx => ctx.highestLevel >= 20,
  }),
  mail('filou-oignon', {
    from: filou,
    address: 'francois@cabinet-filou.fr',
    paragraphs: 3,
    isUnlocked: ctx => ctx.villageId === 'village-clitoland',
  }),
  mail('prince-heritage', {
    from: balkanaille,
    fromName: true,
    address: 'prince.patrick@levallois-royal.li',
    paragraphs: 3,
    spam: true,
    isUnlocked: ctx => ctx.highestLevel >= 30,
  }),
  mail('trompe-tribunal', {
    from: donaldTrompe,
    address: 'donald@trompe-tower.us',
    paragraphs: 3,
    isUnlocked: ctx => ctx.isKingDefeated('trou-du-bide'),
  }),
  mail('muscle-x', {
    from: etronMuscle,
    address: 'noreply@x.x',
    paragraphs: 2,
    isUnlocked: ctx => ctx.isKingDefeated('mont-kouillasse'),
  }),
]
