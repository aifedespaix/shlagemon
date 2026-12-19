import type { LootTierId } from '~/type/lootbox'

/** Ce qu'apporte un palier de Résistance. */
export type ResistancePerk
  = | { kind: 'shlagpur', pct: number }
    | { kind: 'beltCap' }
    | { kind: 'masterDiscount', pct: number }
    | { kind: 'masterBalls', qty: number }
    | { kind: 'ultra' }
    | { kind: 'box' }

export interface ResistanceMilestone {
  /** Nombre de Shlagémons 200/200 à posséder. */
  readonly count: number
  readonly perk: ResistancePerk
  readonly box: LootTierId
}

/** Pas entre deux paliers (le Shlagédex compte 170 espèces). */
export const RESISTANCE_STEP = 10

/** Niveau maximal de la ceinture sans palier, et avec tous. */
export const BELT_BASE_CAP = 4
export const BELT_MAX_LEVEL = 10

/** Points de chance Master par niveau de ceinture. */
export const BELT_POINTS_PER_LEVEL = 0.75

/** Prix en Schlags purs du Master au magasin du labo. */
export const LAB_MASTER_PRICE = 150

/** Dix-sept paliers, un tous les dix Shlagémons 200/200. */
export const resistanceMilestones: readonly ResistanceMilestone[] = [
  {
    count: 10,
    perk: { kind: 'shlagpur', pct: 10 },
    box: 'rare',
  },
  {
    count: 20,
    perk: { kind: 'beltCap' },
    box: 'rare',
  },
  {
    count: 30,
    perk: { kind: 'masterBalls', qty: 3 },
    box: 'epic',
  },
  {
    count: 40,
    perk: { kind: 'masterDiscount', pct: 10 },
    box: 'rare',
  },
  {
    count: 50,
    perk: { kind: 'beltCap' },
    box: 'epic',
  },
  {
    count: 60,
    perk: { kind: 'shlagpur', pct: 10 },
    box: 'rare',
  },
  {
    count: 70,
    perk: { kind: 'ultra' },
    box: 'epic',
  },
  {
    count: 80,
    perk: { kind: 'beltCap' },
    box: 'epic',
  },
  {
    count: 90,
    perk: { kind: 'masterDiscount', pct: 10 },
    box: 'rare',
  },
  {
    count: 100,
    perk: { kind: 'shlagpur', pct: 15 },
    box: 'legendary',
  },
  {
    count: 110,
    perk: { kind: 'beltCap' },
    box: 'epic',
  },
  {
    count: 120,
    perk: { kind: 'ultra' },
    box: 'epic',
  },
  {
    count: 130,
    perk: { kind: 'masterDiscount', pct: 10 },
    box: 'rare',
  },
  {
    count: 140,
    perk: { kind: 'beltCap' },
    box: 'epic',
  },
  {
    count: 150,
    perk: { kind: 'shlagpur', pct: 15 },
    box: 'legendary',
  },
  {
    count: 160,
    perk: { kind: 'ultra' },
    box: 'epic',
  },
  {
    count: 170,
    perk: { kind: 'beltCap' },
    box: 'legendary',
  },
]

/** Rangs affichés, du plus petit au plus grand (par nombre de paliers atteints). */
export const RESISTANCE_RANKS = [0, 1, 3, 6, 10, 14, 17] as const
