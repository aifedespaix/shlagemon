import type { BarContext, BarConversation, BarLine, BarPatron } from '~/type/bar'
import type { Character } from '~/type/character'
import type { SavageZoneId, VillageZoneId } from '~/type/zone'
import { aliceCordonbleu } from '~/data/characters/alice-cordonbleu'
import { donaldTrompe } from '~/data/characters/donald-trompe'
import { elisabethBorgne } from '~/data/characters/elisabeth-borgne'
import { etronMuscle } from '~/data/characters/etron-muscle'
import { jkRalwing } from '~/data/characters/jk-ralwing'
import { marcon } from '~/data/characters/marcon'
import { marineLahaine } from '~/data/characters/marine-lahaine'
import { thaisDescufion } from '~/data/characters/thais-descufion'
import { vladimirPutain } from '~/data/characters/vladimir-putain'
import { zonesData } from '~/data/zones'
import { BALL_TIER_1_MAX_LEVEL, BALL_TIER_2_MAX_LEVEL } from '~/utils/capture'
import { gege, jeanMi, josiane, kevin, mireille, raymond } from './regulars'

const KEY_ROOT = 'data.bar.patrons'

/** Ball level caps, quoted by the patrons who talk about balls. */
const BALL_LEVELS = {
  shlageballMax: BALL_TIER_1_MAX_LEVEL,
  superMax: BALL_TIER_2_MAX_LEVEL,
} as const

/** i18n key of a patron's text. */
function key(patronId: string, path: string): string {
  return `${KEY_ROOT}.${patronId}.${path}`
}

/** Lines `line1`…`lineN` of a patron, with an optional speaker per line. */
function lines(patronId: string, speakers: readonly (Character | undefined)[], prefix = 'line'): BarLine[] {
  return speakers.map((speaker, index) => ({
    text: key(patronId, `${prefix}${index + 1}`),
    params: BALL_LEVELS,
    ...(speaker
      ? { speaker }
      : {}),
  }))
}

/** A choice `choices.<name>` answered by the lines `choices.<name>Reply1`…. */
function choice(patronId: string, name: string, speakers: readonly (Character | undefined)[]) {
  return {
    label: key(patronId, `choices.${name}`),
    reply: lines(patronId, speakers, `choices.${name}Reply`),
  }
}

/**
 * Village whose bar a defeated king drinks in: the first village reached
 * after their zone, so the player meets them right after the victory.
 */
export function barVillageOfKing(zoneId: SavageZoneId): VillageZoneId | undefined {
  const zone = zonesData.find(z => z.id === zoneId)
  if (!zone || zone.type !== 'sauvage')
    return undefined
  const village = zonesData
    .filter(z => z.type === 'village' && z.id !== 'laboratory' && z.minLevel >= zone.maxLevel)
    .sort((a, b) => a.minLevel - b.minLevel)[0]
  return village?.id as VillageZoneId | undefined
}

/** A defeated king, at the bar once beaten. */
function king(
  zoneId: SavageZoneId,
  character: Character,
  speakers: readonly (Character | undefined)[],
  choices: readonly { name: string, speakers: readonly (Character | undefined)[] }[],
): BarPatron {
  const id = `king-${zoneId}`
  const village = barVillageOfKing(zoneId)
  return {
    id,
    character,
    teaser: key(id, 'teaser'),
    villages: village
      ? [village]
      : [],
    isPresent: ctx => ctx.isKingDefeated(zoneId),
    conversation: {
      id,
      lines: lines(id, speakers),
      choices: choices.map(c => choice(id, c.name, c.speakers)),
    },
  }
}

/** Josiane, landlady of every bar. */
const josianePatron: BarPatron = {
  id: 'josiane',
  character: josiane,
  teaser: key('josiane', 'teaser'),
  villages: 'all',
  conversation: {
    id: 'josiane',
    lines: lines('josiane', [undefined, undefined]),
    choices: [
      choice('josiane', 'cola', [undefined]),
      choice('josiane', 'kings', [undefined]),
    ],
  },
}

/** Kévin: balanced types win arenas. */
const kevinPatron: BarPatron = {
  id: 'kevin',
  character: kevin,
  teaser: key('kevin', 'teaser'),
  villages: 'all',
  isRelevant: ctx => ctx.arenaAvailableHere,
  conversation: {
    id: 'kevin',
    lines: lines('kevin', [undefined, undefined, josiane, josiane]),
    choices: [
      choice('kevin', 'chart', [undefined]),
      choice('kevin', 'nod', [undefined]),
    ],
  },
}

/** Gégé: kings' rarity, and how to farm rarity. */
const gegePatron: BarPatron = {
  id: 'gege',
  character: gege,
  teaser: key('gege', 'teaser'),
  villages: 'all',
  isRelevant: ctx => ctx.pendingKing,
  conversation: {
    id: 'gege',
    lines: lines('gege', [
      undefined,
      undefined,
      undefined,
      undefined,
    ]),
    choices: [
      choice('gege', 'thanks', [undefined]),
    ],
  },
}

/** Raymond: the basic Shlageball stops working above level 33. */
const raymondPatron: BarPatron = {
  id: 'raymond',
  character: raymond,
  teaser: key('raymond', 'teaser'),
  villages: 'all',
  isRelevant: ctx => ctx.highestWildLevel > BALL_TIER_1_MAX_LEVEL - 5 && ctx.highestWildLevel <= BALL_TIER_1_MAX_LEVEL + 10,
  conversation: {
    id: 'raymond',
    lines: lines('raymond', [undefined, undefined, josiane]),
    choices: [
      choice('raymond', 'gift', [undefined]),
    ],
  },
}

/** Multi-EXP explained by Josiane, against Jean-Mi's rants. */
function jeanMiConversation(ctx: BarContext): BarConversation {
  const variant = ctx.multiExpUnlocked ? 'unlocked' : 'locked'
  return {
    id: `jean-mi-${variant}`,
    lines: [
      ...lines('jean-mi', [undefined, josiane]),
      {
        text: key('jean-mi', `${variant}.tip1`),
        speaker: josiane,
      },
      {
        text: key('jean-mi', `${variant}.tip2`),
        speaker: josiane,
      },
    ],
    choices: [
      choice('jean-mi', 'job', [undefined, josiane]),
    ],
  }
}

const jeanMiPatron: BarPatron = {
  id: 'jean-mi',
  character: jeanMi,
  teaser: key('jean-mi', 'teaser'),
  villages: 'all',
  isPresent: ctx => ctx.highestLevel >= 20,
  isRelevant: ctx => !ctx.multiExpUnlocked && ctx.highestLevel >= 30,
  conversation: jeanMiConversation,
}

/** Mireille: completing the reachable species boosts the whole team. */
const mireillePatron: BarPatron = {
  id: 'mireille',
  character: mireille,
  teaser: key('mireille', 'teaser'),
  villages: 'all',
  isRelevant: ctx => ctx.reachableDexPercent < 70,
  conversation: {
    id: 'mireille',
    lines: lines('mireille', [undefined, undefined, undefined]),
    choices: [
      choice('mireille', 'show', [undefined]),
    ],
  },
}

/** Donald Trompe: above level 66 only the Hyper-Shlageball works. */
const trompePatron: BarPatron = {
  ...king('trou-du-bide', donaldTrompe, [undefined, undefined, gege, undefined], [
    {
      name: 'count',
      speakers: [undefined],
    },
  ]),
  isRelevant: ctx => ctx.highestWildLevel > BALL_TIER_2_MAX_LEVEL - 5 && ctx.highestWildLevel <= BALL_TIER_2_MAX_LEVEL + 10,
}

/** Every patron of every bar, in the order they are introduced. */
export const barPatrons: readonly BarPatron[] = [
  josianePatron,
  gegePatron,
  kevinPatron,
  raymondPatron,
  jeanMiPatron,
  mireillePatron,
  king('ravin-fesse-molle', marineLahaine, [undefined, undefined, josiane], [
    {
      name: 'beer',
      speakers: [undefined],
    },
    {
      name: 'defeat',
      speakers: [undefined],
    },
  ]),
  king('precipice-nanard', marcon, [undefined, undefined, josiane], [
    {
      name: 'job',
      speakers: [undefined],
    },
    {
      name: 'drink',
      speakers: [undefined],
    },
  ]),
  king('route-du-nawak', aliceCordonbleu, [undefined, undefined, josiane], [
    {
      name: 'josiane',
      speakers: [undefined, josiane],
    },
  ]),
  king('vallee-des-chieurs', jkRalwing, [undefined, undefined, josiane], [
    {
      name: 'biography',
      speakers: [undefined],
    },
  ]),
  trompePatron,
  king('lac-aux-relous', vladimirPutain, [undefined, undefined, josiane], [
    {
      name: 'keep',
      speakers: [undefined],
    },
    {
      name: 'give',
      speakers: [undefined],
    },
  ]),
  king('route-so-dom', thaisDescufion, [undefined, undefined, josiane], [
    {
      name: 'cleaning',
      speakers: [undefined],
    },
  ]),
  king('mont-kouillasse', etronMuscle, [undefined, undefined, josiane], [
    {
      name: 'mars',
      speakers: [undefined],
    },
    {
      name: 'hand',
      speakers: [undefined],
    },
  ]),
  king('paturage-crado', elisabethBorgne, [undefined, undefined, josiane], [
    {
      name: 'fun',
      speakers: [undefined],
    },
  ]),
]
