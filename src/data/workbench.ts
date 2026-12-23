import { binLid } from './items/wearables/binLid'
import { merdantSatchel } from './items/wearables/merdantSatchel'
import { nailBat } from './items/wearables/nailBat'
import { pastisDrip } from './items/wearables/pastisDrip'

/** Une recette de l'Établi : trois potions, dans n'importe quel ordre. */
export interface Recipe {
  result: string
  ingredients: [string, string, string]
}

/** Potions consommées par emplacement quand la recette réussit. */
export const CRAFT_COST = 5

export const recipes: Recipe[] = [
  {
    result: nailBat.id,
    ingredients: ['super-attack-potion', 'super-attack-potion', 'super-vitality-potion'],
  },
  {
    result: binLid.id,
    ingredients: ['super-defense-potion', 'super-defense-potion', 'super-capture-potion'],
  },
  {
    result: pastisDrip.id,
    ingredients: ['super-vitality-potion', 'super-vitality-potion', 'super-xp-potion'],
  },
  {
    result: merdantSatchel.id,
    ingredients: ['hyper-xp-potion', 'hyper-capture-potion', 'hyper-defense-potion'],
  },
]

/** Ce qui peut aller sur l'Établi. */
export const craftablePotions: string[] = [
  'attack',
  'defense',
  'vitality',
  'xp',
  'capture',
]
  .flatMap(stat => [`${stat}-potion`, `super-${stat}-potion`, `hyper-${stat}-potion`])

export function matchRecipe(ingredients: readonly string[]): Recipe | undefined {
  const key = [...ingredients].sort().join('+')
  return recipes.find(r => [...r.ingredients].sort().join('+') === key)
}

/** Quantité de chaque potion qu'une réussite consomme. */
export function recipeCost(ingredients: readonly string[]): Record<string, number> {
  const cost: Record<string, number> = {}
  for (const id of ingredients)
    cost[id] = (cost[id] ?? 0) + CRAFT_COST
  return cost
}
