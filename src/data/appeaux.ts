import type { QuestTarget } from '~/type/quest'

/**
 * Appeaux : dix sifflets qui fixent la tranche de niveaux des sauvages, puis le
 * Grand Appeau qui choisit le niveau exact. Chaque appeau se gagne par une quête,
 * dans l'ordre ; seuls les exploits faits pendant la quête comptent.
 */
export type AppeauCounter = 'morpion' | 'battleship' | 'bjwin' | 'password' | 'contest' | 'waves' | 'hatch' | 'dojo' | 'arenawin' | 'troc' | 'ambush'

export interface Appeau {
  id: string
  min: number
  max: number
  color: string
  goals: { counter: AppeauCounter, need: number }[]
  target: QuestTarget
  /** Niveaux d'anomalie : la quête attend qu'elle ait frappé. */
  anomaly?: boolean
}

function appeau(index: number, id: string, color: string, goals: [AppeauCounter, number][], target: QuestTarget): Appeau {
  return {
    id,
    min: index * 20 + 1,
    max: index * 20 + 20,
    color,
    goals: goals.map(([counter, need]) => ({ counter, need })),
    target,
    anomaly: index >= 5,
  }
}

export const appeaux: Appeau[] = [
  appeau(0, 'morveux', '#65a30d', [
    ['morpion', 3],
  ], { kind: 'poi', poi: 'minigame', zone: 'village-boule' }),
  appeau(1, 'boutonneux', '#16a34a', [
    ['battleship', 1],
  ], { kind: 'poi', poi: 'minigame', zone: 'village-paume' }),
  appeau(2, 'crevards', '#0d9488', [
    ['bjwin', 5],
  ], { kind: 'poi', poi: 'casino' }),
  appeau(3, 'tocards', '#0284c7', [
    ['password', 1],
  ], { kind: 'poi', poi: 'bar' }),
  appeau(4, 'beaufs', '#4f46e5', [
    ['contest', 1],
  ], { kind: 'poi', poi: 'palombiere' }),
  appeau(5, 'lourdauds', '#7c3aed', [
    ['waves', 3],
  ], { kind: 'poi', poi: 'laboratory' }),
  appeau(6, 'relous', '#c026d3', [
    ['hatch', 5],
  ], { kind: 'poi', poi: 'poulailler' }),
  appeau(7, 'cassos', '#db2777', [
    ['dojo', 1],
    ['arenawin', 1],
  ], { kind: 'poi', poi: 'dojo' }),
  appeau(8, 'nervis', '#e11d48', [
    ['troc', 1],
  ], { kind: 'poi', poi: 'bar' }),
  appeau(9, 'apocalypse', '#b91c1c', [
    ['ambush', 3],
  ], { kind: 'zone', zone: 'cratere-des-legends' }),
]

/** Index actif du Grand Appeau (juste après les dix tranches). */
export const GRAND_APPEAU = appeaux.length

/** Mots de passe de l'énigme du PC (français ou anglais). */
export const APPEAU_PASSWORDS = ['gibier', 'prey']

/** Manches du concours d'appeau : longueur de la suite de cris à rejouer. */
export const CONTEST_ROUNDS = [2, 3, 4, 5, 6]
