import type { ItemId } from '~/data/items'

/**
 * Arrivages d'Émmosüce : des articles plus rares que l'étal de l'heure, qui
 * s'ouvrent un par un avec les niveaux 1 à 4 de la cagnotte (le niveau 0 n'en
 * a pas). Prix en « victoires » : une victoire vaut ce que rapporte un combat
 * dans la plus haute zone sauvage accessible (`dollarsPerWin`), avec un
 * plancher en Shlagidollars pour le début de partie. Voir `docs/emmosuce.md`.
 */

export type SpecialReward
  = | { kind: 'shlagpur', amount: number }
    /** `count` œufs, dont `psy` œufs psy garantis, le reste tiré parmi feu, eau, herbe et foudre. */
    | { kind: 'eggs', count: number, psy: number }
    /** Actions Étron Coin au cours du marché, avec une remise moindre que les frais de revente. */
    | { kind: 'shares', count: number }
    | { kind: 'item', id: ItemId, qty: number }

export interface SpecialDef {
  readonly id: string
  /** Niveau de la cagnotte qui l'ouvre (1 à 4). */
  readonly level: 1 | 2 | 3 | 4
  readonly icon: string
  readonly iconClass: string
  readonly reward: SpecialReward
  /** Prix en victoires (ignoré pour les actions, vendues au cours). */
  readonly victories: number
  /** Plancher du prix, en Shlagidollars. */
  readonly floor: number
  /** Exemplaires achetables par jour. */
  readonly daily: number
}

/** Remise sur les actions : plus faible que les 3 % de frais de revente, donc jamais un gain sûr. */
export const SHARES_DISCOUNT = 0.02

export const emmosuceSpecials: readonly SpecialDef[] = [
  {
    id: 'pur100',
    level: 1,
    icon: 'i-game-icons:potion-ball',
    iconClass: 'mask-rainbow',
    reward: { kind: 'shlagpur', amount: 100 },
    victories: 60,
    floor: 3000,
    daily: 1,
  },
  {
    id: 'eggs3',
    level: 1,
    icon: 'i-game-icons:egg-eye',
    iconClass: 'text-orange-500 dark:text-orange-400',
    reward: { kind: 'eggs', count: 3, psy: 0 },
    victories: 24,
    floor: 1500,
    daily: 2,
  },
  {
    id: 'pur500',
    level: 2,
    icon: 'i-game-icons:potion-ball',
    iconClass: 'mask-rainbow',
    reward: { kind: 'shlagpur', amount: 500 },
    victories: 270,
    floor: 15000,
    daily: 1,
  },
  {
    id: 'eggs8',
    level: 2,
    icon: 'i-game-icons:nest-eggs',
    iconClass: 'text-yellow-600 dark:text-yellow-500',
    reward: { kind: 'eggs', count: 8, psy: 1 },
    victories: 64,
    floor: 4000,
    daily: 1,
  },
  {
    id: 'shares100',
    level: 3,
    icon: 'i-mdi:chart-line',
    iconClass: 'text-emerald-600 dark:text-emerald-400',
    reward: { kind: 'shares', count: 100 },
    victories: 0,
    floor: 0,
    daily: 2,
  },
  {
    id: 'elixir1',
    level: 3,
    icon: 'i-game-icons:delicate-perfume',
    iconClass: 'text-yellow-500 dark:text-yellow-300',
    reward: { kind: 'item', id: 'elixir-odeur', qty: 1 },
    victories: 80,
    floor: 8000,
    daily: 1,
  },
  {
    id: 'shares1000',
    level: 4,
    icon: 'i-mdi:chart-areaspline',
    iconClass: 'text-emerald-600 dark:text-emerald-400',
    reward: { kind: 'shares', count: 1000 },
    victories: 0,
    floor: 0,
    daily: 1,
  },
  {
    id: 'elixir3',
    level: 4,
    icon: 'i-game-icons:delicate-perfume',
    iconClass: 'text-yellow-500 dark:text-yellow-300',
    reward: { kind: 'item', id: 'elixir-odeur', qty: 3 },
    victories: 210,
    floor: 24000,
    daily: 1,
  },
  {
    id: 'eggs20',
    level: 4,
    icon: 'i-game-icons:nest-eggs',
    iconClass: 'text-pink-500 dark:text-pink-400',
    reward: { kind: 'eggs', count: 20, psy: 2 },
    victories: 150,
    floor: 10000,
    daily: 1,
  },
]

export function specialDef(id: string): SpecialDef | undefined {
  return emmosuceSpecials.find(s => s.id === id)
}
