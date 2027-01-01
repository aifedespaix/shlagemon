import type { VfMissionId } from '~/data/villageF'
import type { QuestTarget } from '~/type/quest'
import { PC_APP_OF_STAT } from '~/data/pc/unlocks'
import { appeaux } from './appeaux'
import { fetishSock } from './items/wearables/fetishSock'
import { tierceTicket } from './items/wearables/tierceTicket'
import { walkieTalkie } from './items/wearables/walkieTalkie'
import { VF_MISSIONS, vfNeeds, vfWildZone } from './villageF'
import { zonesData } from './zones'

/**
 * Séries de quêtes : un personnage, ses étapes dans l'ordre, ses dialogues
 * (`questSeries.i18n.yml`). Chaque étape relit un compteur déjà sauvegardé,
 * les exploits passés comptent. Une série finie donne un succès.
 */
/*
 * Une quête ne demande jamais d'être fort : ni mode difficile, ni rang, ni
 * sans-faute. Elle compte des choses à faire, dans la difficulté au choix ;
 * les performances sont réservées aux succès.
 */
export interface SeriesStep {
  id: string
  /** Compteur lu (voir `seriesStats` dans `composables/useQuests`). */
  stat: string
  min: number
  target?: QuestTarget
}

export interface QuestSeries {
  id: string
  /** Portrait dans `public/characters/`. */
  giver: string
  icon?: string
  /** Niveau à partir duquel la série se propose ; sert aussi à la récompense. */
  level: number
  steps: SeriesStep[]
  /** Quête cachée : elle n'apparaît qu'une fois sa première étape remplie par hasard. */
  secret?: boolean
  /** Invisible tant que l'anomalie n'a pas frappé (le Village F est secret). */
  anomaly?: boolean
  /** Ne se propose qu'une fois le joueur arrivé au Village F. */
  island?: boolean
  /** Ne se propose qu'une fois la bouteille repêchée : rien ne l'annonce avant. */
  bottle?: boolean
  /** Objet unique remis avec la dernière étape. */
  prize?: string
}

function series(id: string, giver: string, level: number, steps: [string, number, QuestTarget?][], icon?: string): QuestSeries {
  return {
    id,
    giver,
    icon,
    level,
    steps: steps.map(([stat, min, target], i) => ({
      id: `series:${id}:${i + 1}`,
      stat,
      min,
      // La cible dit quelle application du PC il faut, s'il en faut une.
      target: target?.kind === 'poi' && PC_APP_OF_STAT[stat]
        ? { ...target, app: PC_APP_OF_STAT[stat] }
        : target,
    })),
  }
}

function secret(...args: Parameters<typeof series>): QuestSeries {
  return {
    ...series(...args),
    secret: true,
  }
}

/** Trouver l'île, une fois la bouteille repêchée : le signal, puis la traversée. */
const island: QuestSeries = {
  ...series('vfile', 'prof-merdant', 1, [
    [
      'vfsignal',
      1,
      { kind: 'villageF' },
    ],
    [
      'vfland',
      1,
      { kind: 'villageF' },
    ],
  ], 'i-mdi:island'),
  anomaly: true,
  bottle: true,
}

/** Une zone à reprendre : l'émission, les objectifs sur la carte, puis l'infiltration. */
function mission(id: VfMissionId): QuestSeries {
  const zone = vfWildZone(id, zonesData)
  const need = vfNeeds(id)
  const steps: [string, number, QuestTarget?][] = [
    [
      `vfradio:${id}`,
      1,
      { kind: 'villageF' },
    ],
  ]
  if (need.wins) {
    steps.push([
      `vfwins:${id}`,
      need.wins,
      { kind: 'zone', zone },
    ])
  }
  if (need.captures) {
    steps.push([
      `vfcaps:${id}`,
      need.captures,
      { kind: 'zone', zone },
    ])
  }
  if (need.tags) {
    steps.push([
      `vftags:${id}`,
      need.tags,
      { kind: 'villageF' },
    ])
  }
  if (need.customs) {
    steps.push([
      `vfcustoms:${id}`,
      1,
      { kind: 'villageF' },
    ])
  }
  steps.push([
    `vfraid:${id}`,
    1,
    { kind: 'villageF' },
  ])
  return {
    ...series(`vf${id}`, 'prof-merdant', 1, steps, 'i-mdi:flag'),
    anomaly: true,
    island: true,
  }
}

/** Qui donne quoi à la fin. */
const prizes: Record<string, string> = {
  sachatte: walkieTalkie.id,
  dodo: fetishSock.id,
  flambeur: tierceTicket.id,
}

const allSeries: QuestSeries[] = [
  series('appeaux', 'eric-zemmerde', 20, appeaux.flatMap((a, i) => a.steps.map((step, j): [string, number, QuestTarget?] => [
    `appeau-${i + 1}-${j + 1}`,
    1,
    step.target,
  ])), 'i-game-icons:whistle'),
  series('caillou', 'caillou', 10, [
    [
      'king:bois-de-bouffon',
      1,
      { kind: 'zone', zone: 'bois-de-bouffon', king: true },
    ],
    [
      'couch',
      1,
      { kind: 'poi', poi: 'couch' },
    ],
    [
      'hatch',
      1,
      { kind: 'poi', poi: 'poulailler' },
    ],
    [
      'villagewin',
      5,
      { kind: 'poi', poi: 'minigame' },
    ],
    [
      'couch',
      10,
      { kind: 'poi', poi: 'couch' },
    ],
  ]),
  series('balkanusse', 'patrick-balkanusse', 30, [
    [
      'chips',
      1000,
      { kind: 'poi', poi: 'casino' },
    ],
    [
      'donate',
      10,
      { kind: 'poi', poi: 'emmosuce' },
    ],
    [
      'bjhand',
      1,
      { kind: 'poi', poi: 'casino' },
    ],
    [
      'poker',
      1,
      { kind: 'poi', poi: 'casino' },
    ],
    [
      'chips',
      25000,
      { kind: 'poi', poi: 'casino' },
    ],
  ]),
  series('filou', 'francois-filou', 40, [
    [
      'multiexp',
      1,
      { kind: 'multiExp' },
    ],
    [
      'reply',
      3,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'implant',
      1,
      { kind: 'poi', poi: 'factory' },
    ],
    [
      'expedition',
      1,
      { kind: 'poi', poi: 'laboratory' },
    ],
    [
      'implant',
      50,
      { kind: 'poi', poi: 'factory' },
    ],
  ]),
  series('dugenou', 'dugenou-et-fils', 50, [
    [
      'mail',
      3,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'attach',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'expedition',
      3,
      { kind: 'poi', poi: 'laboratory' },
    ],
    [
      'slip',
      1,
      // Oignon se trouve dans la corbeille du cybercafé de Clito Land.
      { kind: 'poi', poi: 'bar', zone: 'village-clitoland' },
    ],
    [
      'asteroids',
      300,
      { kind: 'poi', poi: 'laboratory' },
    ],
  ], 'i-carbon-delivery'),
  series('volore', 'vincent-volore', 50, [
    [
      'like',
      5,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'mail',
      10,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'listen',
      5,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'playlist',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'reply',
      10,
      { kind: 'poi', poi: 'bar' },
    ],
  ], 'i-carbon-money'),
  series('etron', 'etron-muscle', 40, [
    [
      'etrc',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    ['box', 5],
    [
      'etrcwin',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'etrcloss',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'etrc',
      100,
      { kind: 'poi', poi: 'bar' },
    ],
  ]),
  series('bureau', 'prof-merdant', 80, [
    [
      'note',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'folder',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'draw',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'wallpaper',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'bin',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'trash',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'note',
      5,
      { kind: 'poi', poi: 'bar' },
    ],
  ]),
  series('borne', 'jordan-bavardella', 20, [
    [
      'pcgame-mines',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'pcgame-ricochet',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'pcgame-lights',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'pcgame-sokoban',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'pcgame-sudoku',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'pcgame-chess',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'pcgame-picross',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
  ]),
  series('rois', 'prof-merdant', 5, [
    ['kings', 5],
    ['kings', 10],
    ['badge', 4],
    ['kings', 20],
    ['wins', 1000],
  ]),
  series('tourisme', 'ondejeune', 10, [
    [
      'arcade',
      3,
      { kind: 'poi', poi: 'minigame' },
    ],
    [
      'dojo',
      1,
      { kind: 'poi', poi: 'dojo' },
    ],
    [
      'breed',
      1,
      { kind: 'poi', poi: 'breeding' },
    ],
    [
      'rest',
      1,
      { kind: 'poi', poi: 'restHome' },
    ],
    ['burnout', 1],
    [
      'arcade',
      6,
      { kind: 'poi', poi: 'minigame' },
    ],
  ]),
  // Les bricolages d'Elizabeth, du plus simple au plus explosif.
  series('etabli', 'elizabeth-homeless', 50, ([
    ['anvilmet', 1],
    ['fuse', 1],
    ['craft', 1],
    ['ringup', 1],
    ['craft', 4],
    ['forge', 1],
    ['throw', 10],
    ['craft', 8],
  ] as const).map(([stat, min]): [string, number, QuestTarget?] => [
    stat,
    min,
    // Lancer se fait en combat : pas de bâtiment où envoyer le joueur.
    stat === 'throw'
      ? undefined
      : { kind: 'poi', poi: 'workbench' },
  ]), 'i-game-icons:anvil'),
  series('splot', 'ondejeune', 50, [
    [
      'listen',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'splotsearch',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'playlistcover',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'splotsub',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
    // Se désabonner n'aboutit jamais : essayer suffit.
    [
      'splotquit',
      1,
      { kind: 'poi', poi: 'bar' },
    ],
  ], 'i-carbon-headphones'),
  series('sachatte', 'sachatte', 15, [
    ['captures', 50],
    ['ballfail', 10],
    [
      'hatch',
      5,
      { kind: 'poi', poi: 'poulailler' },
    ],
    ['shiny', 3],
    ['captures', 500],
  ]),
  series('these', 'prof-merdant', 30, [
    ['captures', 200],
    ['rarity100', 1],
    [
      'implant',
      10,
      { kind: 'poi', poi: 'factory' },
    ],
    [
      'expedition',
      5,
      { kind: 'poi', poi: 'laboratory' },
    ],
    ['kings', 15],
  ]),
  series('disco', 'prof-merdant', 60, [
    [
      'dance',
      1,
      { kind: 'poi', poi: 'nightclub' },
    ],
    [
      'clubdrink',
      3,
      { kind: 'poi', poi: 'nightclub' },
    ],
    [
      'clubtracks',
      5,
      { kind: 'poi', poi: 'nightclub' },
    ],
    [
      'dance',
      10,
      { kind: 'poi', poi: 'nightclub' },
    ],
    [
      'clubtracks',
      8,
      { kind: 'poi', poi: 'nightclub' },
    ],
    [
      'dance',
      20,
      { kind: 'poi', poi: 'nightclub' },
    ],
    [
      'clubtracks',
      12,
      { kind: 'poi', poi: 'nightclub' },
    ],
  ], 'i-mdi:music'),
  secret('dodo', 'elizabeth-homeless', 10, [
    [
      'rest',
      3,
      { kind: 'poi', poi: 'restHome' },
    ],
    [
      'couch',
      3,
      { kind: 'poi', poi: 'couch' },
    ],
    ['burnout', 5],
    [
      'rest',
      15,
      { kind: 'poi', poi: 'restHome' },
    ],
  ]),
  secret('flambeur', 'bernard-tapi-vert', 40, [
    [
      'casinoloss',
      10,
      { kind: 'poi', poi: 'casino' },
    ],
    [
      'donate',
      5,
      { kind: 'poi', poi: 'emmosuce' },
    ],
    [
      'casinoloss',
      30,
      { kind: 'poi', poi: 'casino' },
    ],
    [
      'casinoloss',
      100,
      { kind: 'poi', poi: 'casino' },
    ],
  ]),
  secret('poubelles', 'pascal-proute', 10, [
    [
      'binopen',
      20,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'trash',
      5,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'note',
      3,
      { kind: 'poi', poi: 'bar' },
    ],
    [
      'binopen',
      50,
      { kind: 'poi', poi: 'bar' },
    ],
  ], 'i-carbon-trash-can'),
  island,
  ...VF_MISSIONS.map(m => mission(m.id)),
]

export const questSeries: QuestSeries[] = allSeries.map(s => ({ ...s, prize: prizes[s.id] }))
