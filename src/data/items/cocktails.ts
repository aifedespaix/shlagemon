import type { Item } from '~/type/item'

/** Stats qu'un cocktail ou la Bouillie peuvent booster. */
export type BoostStat = 'attack' | 'defense' | 'vitality' | 'xp' | 'capture'

export interface CocktailItem extends Item {
  /** Les deux effets bus d'un coup, pour dix minutes. */
  boosts: { stat: BoostStat, percent: number }[]
}

const KEY = 'data.items.cocktails'

// @unocss-include
function drink(id: string, key: string, icon: string, iconClass: string) {
  return {
    id,
    name: `${KEY}.${key}.name`,
    description: `${KEY}.${key}.description`,
    details: `${KEY}.${key}.details`,
    category: 'passif' as const,
    sfxId: 'items-passive-potion' as const,
    icon,
    iconClass,
  }
}

function cocktail(id: string, key: string, icon: string, iconClass: string, stats: [BoostStat, BoostStat]): CocktailItem {
  return {
    ...drink(id, key, icon, iconClass),
    boosts: stats.map(stat => ({ stat, percent: 25 })),
  }
}

export const jaja = cocktail('cocktail-jaja', 'jaja', 'i-game-icons:wine-bottle', 'text-rose-600 dark:text-rose-400', ['attack', 'xp'])
export const grog = cocktail('cocktail-grog', 'grog', 'i-game-icons:beer-stein', 'text-amber-600 dark:text-amber-400', ['defense', 'vitality'])
export const diabolo = cocktail('cocktail-diabolo', 'diabolo', 'i-game-icons:martini', 'text-pink-600 dark:text-pink-400', ['capture', 'xp'])
export const demiPeche = cocktail('cocktail-peche', 'peche', 'i-game-icons:glass-shot', 'text-orange-600 dark:text-orange-400', ['attack', 'defense'])

export const cocktails: CocktailItem[] = [jaja, grog, diabolo, demiPeche]

/** Ce qui reste d'un essai raté : à boire à ses risques. */
export const bouillie: Item = drink('bouillie', 'bouillie', 'i-game-icons:cauldron', 'text-lime-700 dark:text-lime-500')
