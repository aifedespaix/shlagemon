import type { BarContext } from '~/type/bar'
import type { Character } from '~/type/character'
import type { PcMail, PcMailAttachment } from '~/type/pc'
import { balkanusse, dugenou, filou, volore } from '~/data/bar/regulars'
import { androuTarte } from '~/data/characters/androu-tarte'
import { charlesManoir } from '~/data/characters/charles-manoir'
import { donaldTrompe } from '~/data/characters/donald-trompe'
import { etronMuscle } from '~/data/characters/etron-muscle'
import { labbeBiere } from '~/data/characters/labbe-biere'
import { marineLahaine } from '~/data/characters/marine-lahaine'
import { norman } from '~/data/characters/norman'
import { pascalProute } from '~/data/characters/pascal-proute'
import { siphanus } from '~/data/characters/siphanus'
import { willyChevrotine } from '~/data/characters/willy-chevrotine'
import { roundPrice } from '~/utils/barRound'

const KEY_ROOT = 'data.pc.mails'

interface MailSpec {
  readonly from: Character
  readonly address: string
  /** Number of paragraphs, `body1`…`bodyN`. */
  readonly paragraphs: number
  readonly isUnlocked: (ctx: BarContext) => boolean
  readonly spam?: boolean
  readonly bait?: PcMail['bait']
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
    ...(spec.bait
      ? { bait: spec.bait }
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
    from: balkanusse,
    address: 'patrick@cyber-balkanusse.li',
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
    bait: 'toolbar',
    isUnlocked: ctx => ctx.isKingDefeated('bois-de-bouffon'),
  }),
  mail('siphanus-exclu', {
    from: siphanus,
    address: 'exclu@siphanus-leaks.tv',
    paragraphs: 3,
    spam: true,
    bait: 'pubware',
    isUnlocked: ctx => ctx.highestLevel >= 10,
  }),
  mail('willy-appeau', {
    from: willyChevrotine,
    address: 'willy@amis-du-gibier.fr',
    paragraphs: 3,
    isUnlocked: ctx => (ctx.appeauTier ?? 0) >= 3,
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
    isUnlocked: ctx => ctx.clitolandUnlocked,
  }),
  mail('prince-heritage', {
    from: balkanusse,
    fromName: true,
    address: 'prince.patrick@levallois-royal.li',
    paragraphs: 3,
    spam: true,
    bait: 'pubware',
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
  mail('norman-oeuf', {
    from: norman,
    address: 'norman@ma-chaine-officielle.tv',
    paragraphs: 3,
    isUnlocked: ctx => ctx.isKingDefeated('chemin-du-slip'),
  }),
  mail('lahaine-programme', {
    from: marineLahaine,
    address: 'programme@ralliement-national.fr',
    paragraphs: 3,
    isUnlocked: ctx => ctx.isKingDefeated('ravin-fesse-molle'),
  }),
  mail('androu-collaboratrices', {
    from: androuTarte,
    address: 'legal@matrice-exit.ro',
    paragraphs: 3,
    isUnlocked: ctx => ctx.isKingDefeated('bois-de-bouffon') && ctx.highestLevel >= 40,
  }),
  mail('manoir-adhesion', {
    from: charlesManoir,
    address: 'famille@la-grande-famille.org',
    paragraphs: 3,
    spam: true,
    bait: 'patriot',
    isUnlocked: ctx => ctx.isKingDefeated('forteresse-petmoalfiak'),
  }),
  mail('emmosuce-communication', {
    from: labbeBiere,
    address: 'communication@emmosuce.fr',
    paragraphs: 3,
    isUnlocked: ctx => ctx.isKingDefeated('route-aguicheuse'),
  }),
  mail('trompe-grace', {
    from: donaldTrompe,
    address: 'donald@trompe-tower.us',
    paragraphs: 3,
    isUnlocked: ctx => ctx.highestLevel >= 80,
  }),
  mail('volore-abonnement', {
    from: volore,
    address: 'abonnes@volore-media.fr',
    paragraphs: 3,
    spam: true,
    bait: 'toolbar',
    isUnlocked: ctx => ctx.highestLevel >= 80,
  }),
  mail('dugenou-logistique', {
    from: dugenou,
    address: 'logistique@dugenou-et-fils.biz',
    paragraphs: 3,
    isUnlocked: ctx => ctx.clitolandUnlocked,
  }),
]
