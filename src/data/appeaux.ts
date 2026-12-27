import type { PcGameId } from '~/data/pc/games'
import type { PcLockedApp } from '~/data/pc/unlocks'
import type { QuestTarget } from '~/type/quest'
import { villageOf } from '~/data/pc/games'

/**
 * Appeaux : dix sifflets qui fixent la tranche de niveaux des sauvages, puis
 * l'Appeau de l'espace qui choisit le niveau exact. Chaque appeau se gagne par
 * une suite d'épreuves, dans l'ordre ; seuls les exploits faits pendant
 * l'épreuve en cours comptent.
 */
const poi = (place: Extract<QuestTarget, { kind: 'poi' }>['poi'], zone?: string, app?: PcLockedApp): QuestTarget => ({ kind: 'poi', poi: place, zone, app })
const pc = poi('bar')
/** Les jeux du PC ne sont pas les mêmes d'un village à l'autre : on vise le bon. */
const game = (id: PcGameId) => poi('bar', villageOf(id))

/** Ce qu'on compte, et où le faire (rien quand cela se fait partout). */
const TARGETS = {
  morpion: poi('minigame', 'village-boule'),
  navale: poi('minigame', 'village-paume'),
  taquin: poi('minigame', 'village-caca-boudin'),
  connect4: poi('minigame', 'village-cassos-land'),
  mind: poi('minigame', 'village-clitoland'),
  pairs: poi('minigame', 'village-giga-schlag'),
  couch: poi('couch'),
  wins: undefined,
  kings: undefined,
  captures: undefined,
  shiny: undefined,
  box: undefined,
  craft: poi('workbench'),
  ambush: undefined,
  mines: game('mines'),
  chess: game('chess'),
  sudoku: game('sudoku'),
  picross: game('picross'),
  sokoban: game('sokoban'),
  splotsearch: poi('bar', undefined, 'player'),
  etrcwin: poi('bar', undefined, 'etron'),
  barRounds: pc,
  troc: poi('bar', 'village-clitoland'),
  arenawin: poi('arena'),
  arenaAnomaly: poi('arena'),
  challenge: poi('arena'),
  hatch: poi('poulailler'),
  bjwin: poi('casino'),
  poker: poi('casino'),
  tarot: poi('casino'),
  donate: poi('emmosuce'),
  breed: poi('breeding'),
  password: poi('palombiere'),
  contest: poi('palombiere'),
  duel: poi('palombiere'),
  dojo: poi('dojo'),
  implant: poi('factory'),
  rest: poi('restHome'),
  asteroids: poi('laboratory'),
  expedition: poi('laboratory'),
} satisfies Record<string, QuestTarget | undefined>

export type AppeauCounter = keyof typeof TARGETS

export interface AppeauStep {
  counter: AppeauCounter
  need: number
  target?: QuestTarget
}

export interface Appeau {
  id: string
  min: number
  max: number
  color: string
  steps: AppeauStep[]
}

function appeau(index: number, id: string, color: string, steps: [AppeauCounter, number][]): Appeau {
  return {
    id,
    min: index * 20 + 1,
    max: index * 20 + 20,
    color,
    // Chaque suite se termine par le duel de cartes contre Zemmerde.
    steps: [
      ...steps,
      ['duel', 1] as [AppeauCounter, number],
    ]
      .map(([counter, need]) => ({ counter, need, target: TARGETS[counter] })),
  }
}

export const appeaux: Appeau[] = [
  appeau(0, 'morveux', '#65a30d', [
    ['morpion', 3],
    ['couch', 1],
    ['wins', 100],
    ['kings', 1],
    ['mines', 1],
  ]),
  appeau(1, 'boutonneux', '#16a34a', [
    ['navale', 1],
    ['etrcwin', 1],
    ['captures', 50],
    ['poker', 1],
    ['bjwin', 5],
  ]),
  appeau(2, 'crevards', '#0d9488', [
    ['taquin', 1],
    ['hatch', 3],
    ['picross', 1],
    ['craft', 5],
    ['arenawin', 3],
  ]),
  appeau(3, 'tocards', '#0284c7', [
    ['connect4', 1],
    ['breed', 1],
    ['sokoban', 1],
    ['password', 1],
    ['dojo', 2],
  ]),
  appeau(4, 'beaufs', '#4f46e5', [
    ['mind', 1],
    ['sudoku', 1],
    ['implant', 10],
    ['pairs', 1],
    ['contest', 1],
  ]),
  appeau(5, 'lourdauds', '#7c3aed', [
    ['asteroids', 150],
    ['expedition', 3],
    ['rest', 3],
    ['tarot', 1],
    ['couch', 3],
  ]),
  appeau(6, 'relous', '#c026d3', [
    ['shiny', 3],
    ['hatch', 10],
    ['captures', 200],
    ['chess', 1],
    ['splotsearch', 3],
  ]),
  appeau(7, 'cassos', '#db2777', [
    ['kings', 10],
    ['challenge', 1],
    ['dojo', 5],
    ['donate', 10],
    ['box', 20],
  ]),
  appeau(8, 'nervis', '#e11d48', [
    ['troc', 3],
    ['barRounds', 10],
    ['challenge', 3],
    ['bjwin', 10],
    ['arenawin', 1],
  ]),
  appeau(9, 'apocalypse', '#b91c1c', [
    ['ambush', 3],
    ['arenaAnomaly', 3],
    ['asteroids', 500],
    ['wins', 500],
    ['kings', 20],
  ]),
]

/**
 * Les appeaux des niveaux 1 à 100. Les suivants sont le secret de l'anomalie :
 * avant elle, rien ne doit laisser deviner qu'ils existent.
 */
export const APPEAUX_BEFORE_ANOMALY = 5
/** Épreuves par appeau, duel compris. */
export const APPEAU_STEPS = 6

/** Index actif de l'Appeau de l'espace (juste après les dix tranches). */
export const SPACE_APPEAU = appeaux.length

/** Mots de passe de l'énigme du PC (français ou anglais). */
export const APPEAU_PASSWORDS = ['gibier', 'prey']

/** Manches du concours d'appeau : longueur de la suite de cris à rejouer. */
export const CONTEST_ROUNDS = [2, 3, 4, 5, 6]

/** Charges d'un appeau (celui de l'espace en a plus) et victoires sans appeau pour en rendre une. */
export const APPEAU_CHARGES = 20
export const SPACE_APPEAU_CHARGES = 50
export const WINS_PER_CHARGE = 3

export function maxCharges(index: number): number {
  return index === SPACE_APPEAU
    ? SPACE_APPEAU_CHARGES
    : APPEAU_CHARGES
}
