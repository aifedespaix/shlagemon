import type { EtronTier } from '~/data/etronEvents'
import type { Character } from '~/type/character'
import { balkanaille, despoivrieu, filou, zemmerde } from '~/data/bar/regulars'
import { androuTarte } from '~/data/characters/androu-tarte'
import { donaldTrompe } from '~/data/characters/donald-trompe'
import { etronMuscle } from '~/data/characters/etron-muscle'
import { glandhi } from '~/data/characters/glandhi'
import { jkRalwing } from '~/data/characters/jk-ralwing'
import { labbeBiere } from '~/data/characters/labbe-biere'
import { pascalProute } from '~/data/characters/pascal-proute'
import { profMerdant } from '~/data/characters/prof-merdant'
import { siphanus } from '~/data/characters/siphanus'
import { vladimirPutain } from '~/data/characters/vladimir-putain'

/**
 * Mails and messages that pop up while the player follows the market. Each
 * one offers a choice, and every choice has outcomes drawn by weight: some
 * move the market, some give or cost Shlagidolars (counted in rounds, so
 * they follow the player's progress), some give shares.
 */

const KEY = 'data.etronDecisions'

export interface DecisionOutcome {
  /** Relative chance among the choice's outcomes. */
  readonly weight: number
  /** i18n key of what happens. */
  readonly result: string
  /** Market event started by the outcome. */
  readonly event?: { readonly sign: 1 | -1, readonly tier: EtronTier }
  /** Rounds gained (positive) or lost (negative). */
  readonly rounds?: number
  /** Shares given. */
  readonly shares?: number
}

export interface DecisionChoice {
  /** i18n key of the button. */
  readonly label: string
  readonly outcomes: readonly DecisionOutcome[]
}

export interface EtronDecision {
  readonly id: string
  /** `mail` lands in Shlagmail, `message` in Shlag Messenger. */
  readonly channel: 'mail' | 'message'
  readonly from: Character
  /** Fake address, for mails. */
  readonly address?: string
  /** i18n key of the subject, for mails. */
  readonly subject?: string
  /** i18n key of the text. */
  readonly body: string
  readonly choices: readonly DecisionChoice[]
}

export const ETRON_DECISIONS: readonly EtronDecision[] = [
  {
    id: 'tip',
    channel: 'message',
    from: etronMuscle,
    body: `${KEY}.tip.body`,
    choices: [
      {
        label: `${KEY}.tip.c1`,
        outcomes: [
          {
            weight: 70,
            result: `${KEY}.tip.c1r1`,
            event: { sign: 1, tier: 2 },
          },
          {
            weight: 30,
            result: `${KEY}.tip.c1r2`,
            event: { sign: -1, tier: 1 },
          },
        ],
      },
      {
        label: `${KEY}.tip.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.tip.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'sponsor',
    channel: 'mail',
    from: etronMuscle,
    address: 'etron@muscle-coin.x',
    subject: `${KEY}.sponsor.subject`,
    body: `${KEY}.sponsor.body`,
    choices: [
      {
        label: `${KEY}.sponsor.c1`,
        outcomes: [
          {
            weight: 80,
            result: `${KEY}.sponsor.c1r1`,
            event: { sign: 1, tier: 2 },
            rounds: -2,
          },
          {
            weight: 20,
            result: `${KEY}.sponsor.c1r2`,
            event: { sign: -1, tier: 1 },
            rounds: -2,
          },
        ],
      },
      {
        label: `${KEY}.sponsor.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.sponsor.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'airdrop',
    channel: 'message',
    from: siphanus,
    body: `${KEY}.airdrop.body`,
    choices: [
      {
        label: `${KEY}.airdrop.c1`,
        outcomes: [
          { weight: 50, result: `${KEY}.airdrop.c1r1`, shares: 5 },
          { weight: 50, result: `${KEY}.airdrop.c1r2`, rounds: -2 },
        ],
      },
      {
        label: `${KEY}.airdrop.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.airdrop.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'insider',
    channel: 'mail',
    from: filou,
    address: 'francois@cabinet-filou.fr',
    subject: `${KEY}.insider.subject`,
    body: `${KEY}.insider.body`,
    choices: [
      {
        label: `${KEY}.insider.c1`,
        outcomes: [
          {
            weight: 60,
            result: `${KEY}.insider.c1r1`,
            event: { sign: 1, tier: 3 },
            rounds: -2,
          },
          {
            weight: 40,
            result: `${KEY}.insider.c1r2`,
            event: { sign: -1, tier: 2 },
            rounds: -2,
          },
        ],
      },
      {
        label: `${KEY}.insider.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.insider.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'pump-group',
    channel: 'message',
    from: androuTarte,
    body: `${KEY}.pump-group.body`,
    choices: [
      {
        label: `${KEY}.pump-group.c1`,
        outcomes: [
          {
            weight: 50,
            result: `${KEY}.pump-group.c1r1`,
            event: { sign: 1, tier: 2 },
          },
          {
            weight: 50,
            result: `${KEY}.pump-group.c1r2`,
            event: { sign: -1, tier: 2 },
          },
        ],
      },
      {
        label: `${KEY}.pump-group.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.pump-group.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'bar-rumor',
    channel: 'message',
    from: despoivrieu,
    body: `${KEY}.bar-rumor.body`,
    choices: [
      {
        label: `${KEY}.bar-rumor.c1`,
        outcomes: [
          {
            weight: 70,
            result: `${KEY}.bar-rumor.c1r1`,
            event: { sign: -1, tier: 2 },
          },
          { weight: 30, result: `${KEY}.bar-rumor.c1r2` },
        ],
      },
      {
        label: `${KEY}.bar-rumor.c2`,
        outcomes: [
          {
            weight: 60,
            result: `${KEY}.bar-rumor.c2r1`,
            event: { sign: 1, tier: 1 },
          },
          { weight: 40, result: `${KEY}.bar-rumor.c2r2` },
        ],
      },
    ],
  },
  {
    id: 'retweet',
    channel: 'message',
    from: etronMuscle,
    body: `${KEY}.retweet.body`,
    choices: [
      {
        label: `${KEY}.retweet.c1`,
        outcomes: [
          {
            weight: 100,
            result: `${KEY}.retweet.c1r1`,
            event: { sign: 1, tier: 1 },
            rounds: 1,
          },
        ],
      },
      {
        label: `${KEY}.retweet.c2`,
        outcomes: [
          {
            weight: 100,
            result: `${KEY}.retweet.c2r1`,
            event: { sign: -1, tier: 1 },
          },
        ],
      },
    ],
  },
  {
    id: 'interview',
    channel: 'mail',
    from: pascalProute,
    address: 'direct@c-nul.tv',
    subject: `${KEY}.interview.subject`,
    body: `${KEY}.interview.body`,
    choices: [
      {
        label: `${KEY}.interview.c1`,
        outcomes: [
          {
            weight: 50,
            result: `${KEY}.interview.c1r1`,
            event: { sign: 1, tier: 2 },
          },
          {
            weight: 50,
            result: `${KEY}.interview.c1r2`,
            event: { sign: -1, tier: 2 },
          },
        ],
      },
      {
        label: `${KEY}.interview.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.interview.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'tax',
    channel: 'mail',
    from: donaldTrompe,
    address: 'donald@trompe-tower.us',
    subject: `${KEY}.tax.subject`,
    body: `${KEY}.tax.body`,
    choices: [
      {
        label: `${KEY}.tax.c1`,
        outcomes: [
          { weight: 100, result: `${KEY}.tax.c1r1`, rounds: -2 },
        ],
      },
      {
        label: `${KEY}.tax.c2`,
        outcomes: [
          { weight: 50, result: `${KEY}.tax.c2r1`, rounds: -5 },
          { weight: 50, result: `${KEY}.tax.c2r2` },
        ],
      },
    ],
  },
  {
    id: 'bar-menu',
    channel: 'message',
    from: balkanaille,
    body: `${KEY}.bar-menu.body`,
    choices: [
      {
        label: `${KEY}.bar-menu.c1`,
        outcomes: [
          {
            weight: 90,
            result: `${KEY}.bar-menu.c1r1`,
            event: { sign: 1, tier: 2 },
            rounds: -2,
          },
          { weight: 10, result: `${KEY}.bar-menu.c1r2`, rounds: -2 },
        ],
      },
      {
        label: `${KEY}.bar-menu.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.bar-menu.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'phishing',
    channel: 'mail',
    from: vladimirPutain,
    address: 'portefeuille@secure-etrc.ru',
    subject: `${KEY}.phishing.subject`,
    body: `${KEY}.phishing.body`,
    choices: [
      {
        label: `${KEY}.phishing.c1`,
        outcomes: [
          { weight: 80, result: `${KEY}.phishing.c1r1`, rounds: -3 },
          { weight: 20, result: `${KEY}.phishing.c1r2`, shares: 3 },
        ],
      },
      {
        label: `${KEY}.phishing.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.phishing.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'charity',
    channel: 'message',
    from: labbeBiere,
    body: `${KEY}.charity.body`,
    choices: [
      {
        label: `${KEY}.charity.c1`,
        outcomes: [
          {
            weight: 60,
            result: `${KEY}.charity.c1r1`,
            event: { sign: 1, tier: 2 },
            rounds: -1,
          },
          { weight: 40, result: `${KEY}.charity.c1r2`, rounds: -1 },
        ],
      },
      {
        label: `${KEY}.charity.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.charity.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'mining-farm',
    channel: 'mail',
    from: etronMuscle,
    address: 'etron@muscle-coin.x',
    subject: `${KEY}.mining-farm.subject`,
    body: `${KEY}.mining-farm.body`,
    choices: [
      {
        label: `${KEY}.mining-farm.c1`,
        outcomes: [
          { weight: 50, result: `${KEY}.mining-farm.c1r1`, rounds: 3 },
          {
            weight: 50,
            result: `${KEY}.mining-farm.c1r2`,
            event: { sign: -1, tier: 1 },
            rounds: -3,
          },
        ],
      },
      {
        label: `${KEY}.mining-farm.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.mining-farm.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'whale',
    channel: 'message',
    from: zemmerde,
    body: `${KEY}.whale.body`,
    choices: [
      {
        label: `${KEY}.whale.c1`,
        outcomes: [
          { weight: 60, result: `${KEY}.whale.c1r1` },
          {
            weight: 40,
            result: `${KEY}.whale.c1r2`,
            event: { sign: -1, tier: 2 },
          },
        ],
      },
      {
        label: `${KEY}.whale.c2`,
        outcomes: [
          {
            weight: 100,
            result: `${KEY}.whale.c2r1`,
            event: { sign: -1, tier: 2 },
          },
        ],
      },
    ],
  },
  {
    id: 'live',
    channel: 'message',
    from: siphanus,
    body: `${KEY}.live.body`,
    choices: [
      {
        label: `${KEY}.live.c1`,
        outcomes: [
          {
            weight: 55,
            result: `${KEY}.live.c1r1`,
            event: { sign: 1, tier: 2 },
          },
          {
            weight: 45,
            result: `${KEY}.live.c1r2`,
            event: { sign: -1, tier: 1 },
          },
        ],
      },
      {
        label: `${KEY}.live.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.live.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'welcome-gift',
    channel: 'mail',
    from: etronMuscle,
    address: 'etron@muscle-coin.x',
    subject: `${KEY}.welcome-gift.subject`,
    body: `${KEY}.welcome-gift.body`,
    choices: [
      {
        label: `${KEY}.welcome-gift.c1`,
        outcomes: [
          {
            weight: 100,
            result: `${KEY}.welcome-gift.c1r1`,
            rounds: -1,
            shares: 3,
          },
        ],
      },
      {
        label: `${KEY}.welcome-gift.c2`,
        outcomes: [
          {
            weight: 100,
            result: `${KEY}.welcome-gift.c2r1`,
            event: { sign: -1, tier: 1 },
          },
        ],
      },
    ],
  },
  {
    id: 'survey',
    channel: 'mail',
    from: profMerdant,
    address: 'prof@merdant-labo.edu',
    subject: `${KEY}.survey.subject`,
    body: `${KEY}.survey.body`,
    choices: [
      {
        label: `${KEY}.survey.c1`,
        outcomes: [
          {
            weight: 50,
            result: `${KEY}.survey.c1r1`,
            event: { sign: 1, tier: 1 },
          },
          {
            weight: 50,
            result: `${KEY}.survey.c1r2`,
            event: { sign: -1, tier: 1 },
          },
        ],
      },
      {
        label: `${KEY}.survey.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.survey.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'fomo',
    channel: 'message',
    from: balkanaille,
    body: `${KEY}.fomo.body`,
    choices: [
      {
        label: `${KEY}.fomo.c1`,
        outcomes: [
          {
            weight: 100,
            result: `${KEY}.fomo.c1r1`,
            event: { sign: 1, tier: 1 },
          },
        ],
      },
      {
        label: `${KEY}.fomo.c2`,
        outcomes: [
          { weight: 30, result: `${KEY}.fomo.c2r1`, rounds: 1 },
          { weight: 70, result: `${KEY}.fomo.c2r2` },
        ],
      },
    ],
  },
  {
    id: 'fake-audit',
    channel: 'mail',
    from: donaldTrompe,
    address: 'donald@trompe-tower.us',
    subject: `${KEY}.fake-audit.subject`,
    body: `${KEY}.fake-audit.body`,
    choices: [
      {
        label: `${KEY}.fake-audit.c1`,
        outcomes: [
          {
            weight: 60,
            result: `${KEY}.fake-audit.c1r1`,
            event: { sign: 1, tier: 3 },
            rounds: -4,
          },
          {
            weight: 40,
            result: `${KEY}.fake-audit.c1r2`,
            event: { sign: -1, tier: 3 },
            rounds: -4,
          },
        ],
      },
      {
        label: `${KEY}.fake-audit.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.fake-audit.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'meme',
    channel: 'message',
    from: glandhi,
    body: `${KEY}.meme.body`,
    choices: [
      {
        label: `${KEY}.meme.c1`,
        outcomes: [
          {
            weight: 100,
            result: `${KEY}.meme.c1r1`,
            event: { sign: 1, tier: 1 },
          },
        ],
      },
      {
        label: `${KEY}.meme.c2`,
        outcomes: [
          {
            weight: 100,
            result: `${KEY}.meme.c2r1`,
            event: { sign: -1, tier: 1 },
          },
        ],
      },
    ],
  },
  {
    id: 'loan',
    channel: 'mail',
    from: filou,
    address: 'francois@cabinet-filou.fr',
    subject: `${KEY}.loan.subject`,
    body: `${KEY}.loan.body`,
    choices: [
      {
        label: `${KEY}.loan.c1`,
        outcomes: [
          { weight: 60, result: `${KEY}.loan.c1r1`, rounds: 5 },
          { weight: 40, result: `${KEY}.loan.c1r2`, rounds: -3 },
        ],
      },
      {
        label: `${KEY}.loan.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.loan.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'lunch',
    channel: 'message',
    from: pascalProute,
    body: `${KEY}.lunch.body`,
    choices: [
      {
        label: `${KEY}.lunch.c1`,
        outcomes: [
          {
            weight: 50,
            result: `${KEY}.lunch.c1r1`,
            event: { sign: 1, tier: 1 },
          },
          { weight: 50, result: `${KEY}.lunch.c1r2`, rounds: -1 },
        ],
      },
      {
        label: `${KEY}.lunch.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.lunch.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'password',
    channel: 'message',
    from: balkanaille,
    body: `${KEY}.password.body`,
    choices: [
      {
        label: `${KEY}.password.c1`,
        outcomes: [
          { weight: 100, result: `${KEY}.password.c1r1` },
        ],
      },
      {
        label: `${KEY}.password.c2`,
        outcomes: [
          { weight: 30, result: `${KEY}.password.c2r1`, rounds: -2 },
          { weight: 70, result: `${KEY}.password.c2r2` },
        ],
      },
    ],
  },
  {
    id: 'rug-talk',
    channel: 'message',
    from: zemmerde,
    body: `${KEY}.rug-talk.body`,
    choices: [
      {
        label: `${KEY}.rug-talk.c1`,
        outcomes: [
          {
            weight: 70,
            result: `${KEY}.rug-talk.c1r1`,
            event: { sign: -1, tier: 2 },
          },
          { weight: 30, result: `${KEY}.rug-talk.c1r2` },
        ],
      },
      {
        label: `${KEY}.rug-talk.c2`,
        outcomes: [
          {
            weight: 60,
            result: `${KEY}.rug-talk.c2r1`,
            event: { sign: 1, tier: 1 },
          },
          { weight: 40, result: `${KEY}.rug-talk.c2r2` },
        ],
      },
    ],
  },
  {
    id: 'fingers',
    channel: 'mail',
    from: etronMuscle,
    address: 'etron@muscle-coin.x',
    subject: `${KEY}.fingers.subject`,
    body: `${KEY}.fingers.body`,
    choices: [
      {
        label: `${KEY}.fingers.c1`,
        outcomes: [
          { weight: 34, result: `${KEY}.fingers.c1r1`, shares: 10 },
          { weight: 66, result: `${KEY}.fingers.c1r2`, rounds: -1 },
        ],
      },
      {
        label: `${KEY}.fingers.c2`,
        outcomes: [
          { weight: 34, result: `${KEY}.fingers.c2r1`, shares: 10 },
          { weight: 66, result: `${KEY}.fingers.c2r2`, rounds: -1 },
        ],
      },
      {
        label: `${KEY}.fingers.c3`,
        outcomes: [
          { weight: 34, result: `${KEY}.fingers.c3r1`, shares: 10 },
          { weight: 66, result: `${KEY}.fingers.c3r2`, rounds: -1 },
        ],
      },
    ],
  },
  {
    id: 'trading-course',
    channel: 'mail',
    from: androuTarte,
    address: 'topshlag@matrice-exit.ro',
    subject: `${KEY}.trading-course.subject`,
    body: `${KEY}.trading-course.body`,
    choices: [
      {
        label: `${KEY}.trading-course.c1`,
        outcomes: [
          { weight: 75, result: `${KEY}.trading-course.c1r1`, rounds: -2 },
          {
            weight: 25,
            result: `${KEY}.trading-course.c1r2`,
            event: { sign: 1, tier: 1 },
            rounds: -2,
          },
        ],
      },
      {
        label: `${KEY}.trading-course.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.trading-course.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'strike',
    channel: 'message',
    from: etronMuscle,
    body: `${KEY}.strike.body`,
    choices: [
      {
        label: `${KEY}.strike.c1`,
        outcomes: [
          {
            weight: 60,
            result: `${KEY}.strike.c1r1`,
            event: { sign: -1, tier: 1 },
            rounds: 1,
          },
          { weight: 40, result: `${KEY}.strike.c1r2` },
        ],
      },
      {
        label: `${KEY}.strike.c2`,
        outcomes: [
          {
            weight: 100,
            result: `${KEY}.strike.c2r1`,
            event: { sign: 1, tier: 1 },
          },
        ],
      },
    ],
  },
  {
    id: 'mars',
    channel: 'mail',
    from: etronMuscle,
    address: 'etron@muscle-coin.x',
    subject: `${KEY}.mars.subject`,
    body: `${KEY}.mars.body`,
    choices: [
      {
        label: `${KEY}.mars.c1`,
        outcomes: [
          {
            weight: 50,
            result: `${KEY}.mars.c1r1`,
            event: { sign: 1, tier: 3 },
            rounds: -5,
          },
          {
            weight: 50,
            result: `${KEY}.mars.c1r2`,
            event: { sign: -1, tier: 2 },
            rounds: -5,
          },
        ],
      },
      {
        label: `${KEY}.mars.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.mars.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'dividend',
    channel: 'message',
    from: balkanaille,
    body: `${KEY}.dividend.body`,
    choices: [
      {
        label: `${KEY}.dividend.c1`,
        outcomes: [
          { weight: 60, result: `${KEY}.dividend.c1r1`, rounds: 2 },
          { weight: 40, result: `${KEY}.dividend.c1r2` },
        ],
      },
      {
        label: `${KEY}.dividend.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.dividend.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'petition',
    channel: 'mail',
    from: jkRalwing,
    address: 'jk@ralwing-books.uk',
    subject: `${KEY}.petition.subject`,
    body: `${KEY}.petition.body`,
    choices: [
      {
        label: `${KEY}.petition.c1`,
        outcomes: [
          {
            weight: 70,
            result: `${KEY}.petition.c1r1`,
            event: { sign: -1, tier: 2 },
          },
          { weight: 30, result: `${KEY}.petition.c1r2` },
        ],
      },
      {
        label: `${KEY}.petition.c2`,
        outcomes: [
          {
            weight: 60,
            result: `${KEY}.petition.c2r1`,
            event: { sign: 1, tier: 1 },
          },
          { weight: 40, result: `${KEY}.petition.c2r2` },
        ],
      },
    ],
  },
  {
    id: 'cashback',
    channel: 'mail',
    from: vladimirPutain,
    address: 'cashback@etrc-cadeaux.ru',
    subject: `${KEY}.cashback.subject`,
    body: `${KEY}.cashback.body`,
    choices: [
      {
        label: `${KEY}.cashback.c1`,
        outcomes: [
          { weight: 30, result: `${KEY}.cashback.c1r1`, rounds: 3 },
          { weight: 70, result: `${KEY}.cashback.c1r2`, rounds: -1 },
        ],
      },
      {
        label: `${KEY}.cashback.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.cashback.c2r1` },
        ],
      },
    ],
  },
  {
    id: 'flash-sale',
    channel: 'message',
    from: siphanus,
    body: `${KEY}.flash-sale.body`,
    choices: [
      {
        label: `${KEY}.flash-sale.c1`,
        outcomes: [
          {
            weight: 70,
            result: `${KEY}.flash-sale.c1r1`,
            event: { sign: -1, tier: 2 },
          },
          { weight: 30, result: `${KEY}.flash-sale.c1r2` },
        ],
      },
      {
        label: `${KEY}.flash-sale.c2`,
        outcomes: [
          {
            weight: 70,
            result: `${KEY}.flash-sale.c2r1`,
            event: { sign: 1, tier: 1 },
          },
          { weight: 30, result: `${KEY}.flash-sale.c2r2` },
        ],
      },
    ],
  },
  {
    id: 'welcome-bar',
    channel: 'message',
    from: despoivrieu,
    body: `${KEY}.welcome-bar.body`,
    choices: [
      {
        label: `${KEY}.welcome-bar.c1`,
        outcomes: [
          {
            weight: 70,
            result: `${KEY}.welcome-bar.c1r1`,
            event: { sign: 1, tier: 1 },
            rounds: -1,
          },
          { weight: 30, result: `${KEY}.welcome-bar.c1r2`, rounds: -1 },
        ],
      },
      {
        label: `${KEY}.welcome-bar.c2`,
        outcomes: [
          { weight: 100, result: `${KEY}.welcome-bar.c2r1` },
        ],
      },
    ],
  },
]

export function etronDecision(id: string): EtronDecision | undefined {
  return ETRON_DECISIONS.find(d => d.id === id)
}

/**
 * Where a choice pushes the market on average: 1 up, -1 down, 0 when it does
 * not touch the market (or cancels out). Outcomes are weighted by their
 * strength, so a likely small rise beats a rare small fall.
 */
export function choiceTrend(choice: DecisionChoice): -1 | 0 | 1 {
  let net = 0
  for (const o of choice.outcomes) {
    if (o.event)
      net += o.weight * o.event.sign * o.event.tier
  }
  return net > 0
    ? 1
    : net < 0
      ? -1
      : 0
}
