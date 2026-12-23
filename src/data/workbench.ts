import type { BoostStat } from './items/cocktails'
import type { Item } from '~/type/item'
import { allItems } from './items'
import { demiPeche, diabolo, grog, jaja } from './items/cocktails'
import { throwables } from './items/throwables'
import { binLid } from './items/wearables/binLid'
import { merdantSatchel } from './items/wearables/merdantSatchel'
import { nailBat } from './items/wearables/nailBat'
import { pastisDrip } from './items/wearables/pastisDrip'

/**
 * Une énigme de l'Établi : trois potions, dans n'importe quel ordre.
 * Le matos se fabrique une fois, les cocktails à volonté.
 */
export interface Recipe {
  kind: 'gear' | 'cocktail'
  result: string
  ingredients: [string, string, string]
}

/** Potions consommées par emplacement : le matos coûte cher, le cocktail une dose. */
export const RECIPE_COST: Record<Recipe['kind'], number> = { gear: 5, cocktail: 1 }

function gear(result: string, ...ingredients: Recipe['ingredients']): Recipe {
  return { kind: 'gear', result, ingredients }
}

function mix(result: string, ...ingredients: Recipe['ingredients']): Recipe {
  return { kind: 'cocktail', result, ingredients }
}

export const recipes: Recipe[] = [
  gear(nailBat.id, 'super-attack-potion', 'super-attack-potion', 'super-vitality-potion'),
  gear(binLid.id, 'super-defense-potion', 'super-defense-potion', 'super-capture-potion'),
  gear(pastisDrip.id, 'super-vitality-potion', 'super-vitality-potion', 'super-xp-potion'),
  gear(merdantSatchel.id, 'hyper-xp-potion', 'hyper-capture-potion', 'hyper-defense-potion'),
  mix(jaja.id, 'attack-potion', 'attack-potion', 'xp-potion'),
  mix(grog.id, 'defense-potion', 'defense-potion', 'vitality-potion'),
  mix(diabolo.id, 'capture-potion', 'capture-potion', 'xp-potion'),
  mix(demiPeche.id, 'attack-potion', 'attack-potion', 'defense-potion'),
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

/** Quantité de chaque potion qu'une fabrication consomme. */
export function recipeCost(recipe: Recipe): Record<string, number> {
  const cost: Record<string, number> = {}
  for (const id of recipe.ingredients)
    cost[id] = (cost[id] ?? 0) + RECIPE_COST[recipe.kind]
  return cost
}

/** Potions identiques consommées par une fusion. */
export const FUSION_SIZE = 3

export interface Fusion {
  from: string
  to: string
  /** Frais de fusion en Shlagidollars. */
  fee: number
}

const tierPrefixes = ['', 'super-', 'hyper-']

/**
 * La fusion qui part de cette potion, s'il y a un palier au-dessus.
 * Les frais valent la moitié du prix de la potion obtenue, soit son prix de
 * revente : sans eux, acheter des normales pour revendre des hyper rapporterait.
 */
export function fusionOf(id: string): Fusion | undefined {
  if (!craftablePotions.includes(id) || id.startsWith('hyper-'))
    return undefined
  const stat = id.replace(/^super-/, '')
  const to = `${tierPrefixes[id === stat
    ? 1
    : 2]}${stat}`
  const price = (allItems as readonly Item[]).find(i => i.id === to)?.price ?? 0
  return {
    from: id,
    to,
    fee: Math.floor(price / 2),
  }
}

/** Potions fondues dans un anneau pour le monter d'un cran. */
export const UPGRADE_COST = 15

export interface Upgrade {
  from: string
  to: string
  potion: string
}

/**
 * Les anneaux sont uniques : pas de fusion à trois. On les monte en y coulant
 * des potions de leur stat, super pour l'anneau avancé, hyper pour l'amulette.
 */
export const upgrades: Upgrade[] = (['attack', 'defense', 'vitality', 'xp'] satisfies BoostStat[])
  .flatMap(stat => [
    { from: `${stat}-ring`, to: `advanced-${stat}-ring`, potion: `super-${stat}-potion` },
    { from: `advanced-${stat}-ring`, to: `${stat}-amulet`, potion: `hyper-${stat}-potion` },
  ])

/** L'objet à lancer qui sort de trois de ces potions (hyper seulement). */
export function throwableFrom(id: string): string | undefined {
  return throwables.find(t => t.from === id)?.id
}
