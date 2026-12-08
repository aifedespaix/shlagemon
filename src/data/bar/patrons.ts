import type { BarChoice, BarContext, BarConversation, BarLine, BarPatron, BarTalk } from '~/type/bar'
import type { Character } from '~/type/character'
import type { SavageZoneId, VillageZoneId } from '~/type/zone'
import { aliceCordonbleu } from '~/data/characters/alice-cordonbleu'
import { caillou } from '~/data/characters/caillou'
import { donaldTrompe } from '~/data/characters/donald-trompe'
import { elisabethBorgne } from '~/data/characters/elisabeth-borgne'
import { etronMuscle } from '~/data/characters/etron-muscle'
import { jkRalwing } from '~/data/characters/jk-ralwing'
import { marcon } from '~/data/characters/marcon'
import { marineLahaine } from '~/data/characters/marine-lahaine'
import { ondejeune } from '~/data/characters/ondejeune'
import { thaisDescufion } from '~/data/characters/thais-descufion'
import { vladimirPutain } from '~/data/characters/vladimir-putain'
import { zonesData } from '~/data/zones'
import { BALL_TIER_1_MAX_LEVEL, BALL_TIER_2_MAX_LEVEL } from '~/utils/capture'
import { balkanaille, bavardella, despoivrieu, filou, moranus, zemmerde } from './regulars'

const KEY_ROOT = 'data.bar.patrons'

/** Ball level caps, quoted by the patrons who talk about balls. */
const BALL_LEVELS = {
  shlageballMax: BALL_TIER_1_MAX_LEVEL,
  superMax: BALL_TIER_2_MAX_LEVEL,
} as const

/** Speakers of a talk's lines; `undefined` is the patron themself. */
type Speakers = readonly (Character | undefined)[]

/** i18n key of a patron's text. */
function key(patronId: string, path: string): string {
  return `${KEY_ROOT}.${patronId}.${path}`
}

/** Lines `<prefix>1`…`<prefix>N`, with an optional speaker per line. */
function lines(base: string, speakers: Speakers, prefix = 'line'): BarLine[] {
  return speakers.map((speaker, index) => ({
    text: `${base}.${prefix}${index + 1}`,
    params: BALL_LEVELS,
    ...(speaker
      ? { speaker }
      : {}),
  }))
}

/** A choice `choices.<name>` answered by the lines `choices.<name>Reply1`…. */
function choice(base: string, name: string, speakers: Speakers): BarChoice {
  return {
    label: `${base}.choices.${name}`,
    say: `${base}.choices.${name}Say`,
    reply: lines(base, speakers, `choices.${name}Reply`),
  }
}

interface TalkSpec {
  /** Speakers of the lines. */
  readonly speakers: Speakers
  /** Choices offered at the end, with the speakers of their reply. */
  readonly choices?: Readonly<Record<string, Speakers>>
  readonly isUnlocked?: (ctx: BarContext) => boolean
  readonly isRelevant?: (ctx: BarContext) => boolean
  /** Conversation id, `<patron>-<talk>` by default. */
  readonly id?: string
}

/** A talk whose texts live under `<patron>.<talk>` in the translations. */
function talk(patronId: string, name: string, spec: TalkSpec): BarTalk {
  const base = key(patronId, name)
  const conversation: BarConversation = {
    id: spec.id ?? `${patronId}-${name}`,
    lines: lines(base, spec.speakers),
    choices: Object.entries(spec.choices ?? {}).map(([choiceName, speakers]) => choice(base, choiceName, speakers)),
  }
  return {
    conversation,
    ...(spec.isUnlocked
      ? { isUnlocked: spec.isUnlocked }
      : {}),
    ...(spec.isRelevant
      ? { isRelevant: spec.isRelevant }
      : {}),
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

/** Level cap of a wild zone. */
function zoneMaxLevel(zoneId: SavageZoneId): number {
  const zone = zonesData.find(z => z.id === zoneId)
  return zone?.type === 'sauvage'
    ? zone.maxLevel
    : 0
}

/**
 * A defeated king, at the bar once beaten: the defeat talk first, then a
 * second talk once the player went fifteen levels further.
 */
function king(
  zoneId: SavageZoneId,
  character: Character,
  defeat: TalkSpec,
  later: TalkSpec,
  overrides: Partial<Pick<TalkSpec, 'isRelevant'>> = {},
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
    talks: [
      talk(id, 'defeat', {
        ...defeat,
        ...overrides,
        id,
      }),
      talk(id, 'later', {
        ...later,
        isUnlocked: ctx => ctx.highestLevel >= zoneMaxLevel(zoneId) + 15,
      }),
    ],
  }
}

/** Wild levels around a ball cap, when the player needs the next ball. */
function nearBallCap(ctx: BarContext): boolean {
  return [BALL_TIER_1_MAX_LEVEL, BALL_TIER_2_MAX_LEVEL]
    .some(cap => ctx.highestWildLevel > cap - 5 && ctx.highestWildLevel <= cap + 10)
}

/** François Filou's Multi-EXP talk, adapted to whether it is unlocked. */
function multiExpTalk(): BarTalk {
  const base = key('francois-filou', 'multiexp')
  const variants = (['locked', 'unlocked'] as const).map((variant): BarConversation => ({
    id: `francois-filou-multiexp-${variant}`,
    lines: [
      ...lines(base, [undefined, undefined]),
      { text: `${base}.${variant}.tip1`, speaker: balkanaille },
      { text: `${base}.${variant}.tip2`, speaker: balkanaille },
    ],
    choices: [
      choice(base, 'job', [undefined]),
    ],
  }))
  return {
    isRelevant: ctx => !ctx.multiExpUnlocked && ctx.highestLevel >= 30,
    conversation: ctx => variants[ctx.multiExpUnlocked ? 1 : 0],
    variants,
  }
}

/** Every patron of every bar, in the order they stand at the counter. */
export const barPatrons: readonly BarPatron[] = [
  {
    id: 'patrick-balkanaille',
    character: balkanaille,
    teaser: key('patrick-balkanaille', 'teaser'),
    villages: 'all',
    talks: [
      talk('patrick-balkanaille', 'welcome', {
        speakers: [undefined, undefined, undefined],
        choices: {
          card: [undefined],
          prison: [undefined],
        },
      }),
      talk('patrick-balkanaille', 'taxes', {
        speakers: [undefined, undefined],
        choices: {
          unfair: [undefined],
        },
        isUnlocked: ctx => ctx.highestLevel >= 40,
      }),
    ],
  },
  {
    id: 'gerard-despoivrieu',
    character: despoivrieu,
    teaser: key('gerard-despoivrieu', 'teaser'),
    villages: 'all',
    talks: [
      talk('gerard-despoivrieu', 'intro', {
        speakers: [undefined, undefined, balkanaille],
        choices: {
          step: [undefined],
          cheers: [undefined],
        },
      }),
      talk('gerard-despoivrieu', 'balls', {
        speakers: [undefined, undefined, balkanaille],
        choices: {
          shop: [undefined],
        },
        isRelevant: nearBallCap,
      }),
      talk('gerard-despoivrieu', 'russia', {
        speakers: [undefined, undefined, balkanaille],
        isUnlocked: ctx => ctx.highestLevel >= 60,
      }),
    ],
  },
  {
    id: 'eric-zemmerde',
    character: zemmerde,
    teaser: key('eric-zemmerde', 'teaser'),
    villages: 'all',
    talks: [
      talk('eric-zemmerde', 'intro', {
        speakers: [undefined, undefined, balkanaille],
        choices: {
          name: [undefined],
        },
      }),
      talk('eric-zemmerde', 'rarity', {
        speakers: [
          undefined,
          undefined,
          balkanaille,
          balkanaille,
        ],
        choices: {
          thanks: [undefined],
        },
        isRelevant: ctx => ctx.pendingKing,
      }),
      talk('eric-zemmerde', 'books', {
        speakers: [undefined, undefined, balkanaille],
        isUnlocked: ctx => ctx.highestLevel >= 50,
      }),
    ],
  },
  {
    id: 'jordan-bavardella',
    character: bavardella,
    teaser: key('jordan-bavardella', 'teaser'),
    villages: 'all',
    talks: [
      talk('jordan-bavardella', 'intro', {
        speakers: [undefined, undefined, balkanaille],
        choices: {
          plan: [undefined],
        },
      }),
      talk('jordan-bavardella', 'types', {
        speakers: [undefined, undefined, balkanaille],
        choices: {
          chart: [undefined],
        },
        isRelevant: ctx => ctx.arenaAvailableHere,
      }),
      talk('jordan-bavardella', 'europe', {
        speakers: [undefined, undefined, balkanaille],
        isUnlocked: ctx => ctx.hasBadge('arena40'),
      }),
    ],
  },
  {
    id: 'francois-filou',
    character: filou,
    teaser: key('francois-filou', 'teaser'),
    villages: 'all',
    isPresent: ctx => ctx.highestLevel >= 20,
    talks: [
      talk('francois-filou', 'intro', {
        speakers: [undefined, undefined, balkanaille],
        choices: {
          wife: [undefined],
        },
      }),
      multiExpTalk(),
      talk('francois-filou', 'trial', {
        speakers: [undefined, undefined, balkanaille],
        isUnlocked: ctx => ctx.highestLevel >= 70,
      }),
    ],
  },
  {
    id: 'nadine-moranus',
    character: moranus,
    teaser: key('nadine-moranus', 'teaser'),
    villages: 'all',
    talks: [
      talk('nadine-moranus', 'intro', {
        speakers: [undefined, undefined, balkanaille],
        choices: {
          friend: [undefined],
        },
      }),
      talk('nadine-moranus', 'dex', {
        speakers: [undefined, undefined, balkanaille],
        choices: {
          show: [undefined],
        },
        isRelevant: ctx => ctx.reachableDexPercent < 70,
      }),
      talk('nadine-moranus', 'tweet', {
        speakers: [undefined, undefined, balkanaille],
        isUnlocked: ctx => ctx.highestLevel >= 45,
      }),
    ],
  },
  {
    id: 'ondejeune',
    character: ondejeune,
    teaser: key('ondejeune', 'teaser'),
    villages: 'all',
    talks: [
      talk('ondejeune', 'intro', {
        speakers: [undefined, undefined, balkanaille],
        choices: {
          breakfast: [undefined],
        },
        isRelevant: ctx => ctx.highestLevel < 15,
      }),
      talk('ondejeune', 'eggs', {
        speakers: [undefined, undefined, balkanaille],
        isUnlocked: ctx => ctx.highestLevel >= 60,
      }),
    ],
  },
  {
    id: 'caillou',
    character: caillou,
    teaser: key('caillou', 'teaser'),
    villages: 'all',
    talks: [
      talk('caillou', 'intro', {
        speakers: [undefined, undefined, balkanaille],
        choices: {
          hair: [undefined],
        },
        isRelevant: ctx => ctx.highestLevel < 15,
      }),
      talk('caillou', 'click', {
        speakers: [undefined, undefined, balkanaille],
        isUnlocked: ctx => ctx.highestLevel >= 8,
      }),
    ],
  },
  king('ravin-fesse-molle', marineLahaine, {
    speakers: [undefined, undefined, balkanaille],
    choices: {
      beer: [undefined],
      defeat: [undefined],
    },
  }, {
    speakers: [undefined, undefined, balkanaille],
  }),
  king('precipice-nanard', marcon, {
    speakers: [undefined, undefined, balkanaille],
    choices: {
      job: [undefined],
      drink: [undefined],
    },
  }, {
    speakers: [undefined, undefined, balkanaille],
  }),
  king('route-du-nawak', aliceCordonbleu, {
    speakers: [undefined, undefined, balkanaille],
    choices: {
      patrick: [undefined, balkanaille],
    },
  }, {
    speakers: [undefined, undefined, balkanaille],
  }),
  king('vallee-des-chieurs', jkRalwing, {
    speakers: [undefined, undefined, balkanaille],
    choices: {
      biography: [undefined],
    },
  }, {
    speakers: [undefined, undefined, balkanaille],
  }),
  king('trou-du-bide', donaldTrompe, {
    speakers: [
      undefined,
      undefined,
      despoivrieu,
      undefined,
    ],
    choices: {
      count: [undefined],
    },
  }, {
    speakers: [undefined, despoivrieu, undefined],
  }, { isRelevant: nearBallCap }),
  king('lac-aux-relous', vladimirPutain, {
    speakers: [undefined, undefined, balkanaille],
    choices: {
      keep: [undefined],
      give: [undefined],
    },
  }, {
    speakers: [undefined, undefined, balkanaille],
  }),
  king('route-so-dom', thaisDescufion, {
    speakers: [undefined, undefined, balkanaille],
    choices: {
      cleaning: [undefined],
    },
  }, {
    speakers: [undefined, undefined, balkanaille],
  }),
  king('mont-kouillasse', etronMuscle, {
    speakers: [undefined, undefined, balkanaille],
    choices: {
      mars: [undefined],
      hand: [undefined],
    },
  }, {
    speakers: [undefined, undefined, balkanaille],
  }),
  king('paturage-crado', elisabethBorgne, {
    speakers: [undefined, undefined, balkanaille],
    choices: {
      fun: [undefined],
    },
  }, {
    speakers: [undefined, undefined, balkanaille],
  }),
]
