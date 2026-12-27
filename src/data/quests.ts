import type { PcLockedApp } from '~/data/pc/unlocks'
import type { QuestChapter, QuestStep, ZoneBook } from '~/type/quest'
import type { SavageZone } from '~/type/zone'
import { zonesData } from '~/data/zones'

/**
 * Quêtes : la principale suit l'ordre réel des rois de zone, les carnets
 * couvrent chaque zone, les découvertes chaque mécanique. Les conditions sont
 * évaluées dans `utils/quests.ts`.
 */
export const savageQuestZones = zonesData
  .filter((z): z is SavageZone => z.type === 'sauvage' && z.maxLevel > 0)
  .sort((a, b) => a.minLevel - b.minLevel)

function kings(from: number, to: number): QuestStep[] {
  return savageQuestZones.slice(from, to).map(z => ({
    id: `king:${z.id}`,
    label: 'data.quests.step.king',
    zone: z.id,
    target: { kind: 'zone', zone: z.id, king: true },
    level: z.maxLevel,
  }))
}

function badge(arena: 'arena20' | 'arena40' | 'arena60' | 'arena80', village: string, level: number): QuestStep {
  return {
    id: `badge:${arena}`,
    label: `data.quests.step.${arena}`,
    zone: village,
    target: { kind: 'zone', zone: village },
    level,
  }
}

export const questChapters: QuestChapter[] = [
  {
    id: 'gland',
    box: 'normal',
    steps: [
      ...kings(0, 2),
      {
        id: 'visit:village-veaux-du-gland',
        label: 'data.quests.step.visit',
        zone: 'village-veaux-du-gland',
        target: { kind: 'zone', zone: 'village-veaux-du-gland' },
        level: 10,
        optional: true,
      },
    ],
  },
  {
    id: 'couillasses',
    box: 'normal',
    steps: [
      ...kings(2, 4),
      badge('arena20', 'village-boule', 20),
    ],
  },
  {
    id: 'ruisselle',
    box: 'rare',
    steps: [
      ...kings(4, 8),
      badge('arena40', 'village-paume', 40),
    ],
  },
  {
    id: 'maree',
    box: 'rare',
    steps: [
      ...kings(8, 10),
      {
        id: 'visit:village-caca-boudin',
        label: 'data.quests.step.visit',
        zone: 'village-caca-boudin',
        target: { kind: 'zone', zone: 'village-caca-boudin' },
        level: 50,
        optional: true,
      },
    ],
  },
  {
    id: 'reproduction',
    box: 'rare',
    steps: [
      ...kings(10, 12),
      badge('arena60', 'village-cassos-land', 60),
      {
        id: 'breed',
        label: 'data.quests.step.breed',
        target: { kind: 'poi', poi: 'breeding' },
        level: 60,
        optional: true,
      },
    ],
  },
  {
    id: 'mur',
    box: 'epic',
    steps: [
      ...kings(12, 16),
      badge('arena80', 'village-clitoland', 80),
      {
        id: 'dojo',
        label: 'data.quests.step.dojo',
        target: { kind: 'poi', poi: 'dojo' },
        level: 80,
        optional: true,
      },
    ],
  },
  {
    id: 'dernier-verre',
    box: 'epic',
    steps: [
      ...kings(16, 20),
      {
        id: 'implant',
        label: 'data.quests.step.implant',
        target: { kind: 'poi', poi: 'factory' },
        level: 100,
        optional: true,
      },
    ],
  },
  {
    id: 'six-cases',
    box: 'legendary',
    steps: [
      {
        id: 'lab',
        label: 'data.quests.step.lab',
        target: { kind: 'missing' },
        level: 100,
      },
      {
        id: 'legends',
        label: 'data.quests.step.legends',
        target: { kind: 'poi', poi: 'laboratory' },
        level: 100,
      },
      {
        id: 'fulldex',
        label: 'data.quests.step.fulldex',
        target: { kind: 'missing' },
        level: 100,
      },
    ],
  },
  {
    id: 'fache',
    box: 'legendary',
    anomaly: true,
    steps: [
      { id: 'croa', label: 'data.quests.step.croa', level: 100 },
      {
        id: 'belt',
        label: 'data.quests.step.belt',
        target: { kind: 'poi', poi: 'laboratory' },
        level: 100,
      },
      {
        id: 'resistance',
        label: 'data.quests.step.resistance',
        target: { kind: 'poi', poi: 'laboratory' },
        level: 100,
      },
    ],
  },
  {
    // Secret jusqu'à l'annonce de Merdant : visible seulement ensuite, et passe devant tout le reste.
    id: 'epreuve',
    box: 'epic',
    anomaly: true,
    final: true,
    steps: [
      {
        id: 'finalboss',
        label: 'data.quests.step.finalboss',
        target: { kind: 'poi', poi: 'laboratory' },
        level: 100,
      },
    ],
  },
]

export const zoneBooks: ZoneBook[] = savageQuestZones.map(z => ({
  zone: z.id,
  level: z.maxLevel,
  species: (z.shlagemons ?? []).filter(m => m.speciality !== 'legendary').map(m => m.id),
}))

export const bookStamps = ['species', 'king', 'rarity'] as const
export type BookStamp = typeof bookStamps[number]
export const bookStampId = (zone: string, stamp: BookStamp) => `book:${zone}:${stamp}`

export interface Discovery {
  id: string
  icon: string
  target: NonNullable<QuestStep['target']>
  level: number
}

function poi(id: string, icon: string, place: Extract<NonNullable<QuestStep['target']>, { kind: 'poi' }>['poi'], level: number, app?: PcLockedApp): Discovery {
  return {
    id: `discover:${id}`,
    icon,
    target: { kind: 'poi', poi: place, app },
    level,
  }
}

export const discoveries: Discovery[] = [
  poi('rest', 'i-carbon-pillow', 'restHome', 10),
  poi('emmosuce', 'i-carbon-favorite', 'emmosuce', 10),
  poi('pcgame', 'i-carbon-screen', 'bar', 10),
  poi('mail', 'i-carbon-email', 'bar', 10),
  poi('reply', 'i-carbon-chat', 'bar', 20, 'messenger'),
  poi('couch', 'i-mdi-sofa', 'couch', 20),
  poi('minigame', 'i-carbon-game-console', 'minigame', 20),
  poi('casino', 'i-mdi-cards-playing', 'casino', 40),
  poi('egg', 'i-mdi-egg-outline', 'poulailler', 50),
  {
    id: 'discover:multiexp',
    icon: 'i-carbon-share-knowledge',
    target: { kind: 'multiExp' },
    level: 40,
  },
  {
    id: 'discover:expedition',
    icon: 'i-carbon-rocket',
    target: { kind: 'poi', poi: 'laboratory' },
    level: 100,
  },
  poi('etrc', 'i-carbon-chart-line', 'bar', 40, 'etron'),
]

/** Arc test : Ondéjeune, « Le petit déj ». Quatre temps, dans l'ordre. */
export const ARC_ID = 'ondejeune'
export const arcSteps = [1, 2, 3, 4].map(n => `arc:${ARC_ID}:${n}`)
export const ARC_VILLAGE = 'village-veaux-du-gland'
export const ARC_LEVEL = 10

/** Titres affichables sous le pseudo. */
export const bookTitles = [
  { id: 'books3', books: 3 },
  { id: 'books10', books: 10 },
  { id: 'books20', books: 20 },
] as const
