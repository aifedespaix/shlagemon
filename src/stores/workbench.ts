import { defineStore } from 'pinia'
import { matchRecipe, recipeCost } from '~/data/workbench'

export type CraftOutcome
  = | { kind: 'crafted', item: string }
    | { kind: 'owned', item: string }
    | { kind: 'short', item: string }
    | { kind: 'mush' }
    | { kind: 'empty' }

/** L'Établi : bricoler les potions en surplus, et retenir les recettes trouvées. */
export const useWorkbenchStore = defineStore('workbench', () => {
  /** Objets dont la recette est connue. */
  const known = ref<Record<string, true>>({})

  function owns(itemId: string): boolean {
    return !!useInventoryStore().items[itemId]
      || useShlagedexStore().shlagemons.some(m => m.heldItemId === itemId)
  }

  /**
   * Essaie trois potions. Un raté en consomme une de chaque ; une recette
   * trouvée sans assez de stock est retenue sans rien consommer.
   */
  function craft(ingredients: readonly string[]): CraftOutcome {
    const inventory = useInventoryStore()
    const needed: Record<string, number> = {}
    for (const id of ingredients)
      needed[id] = (needed[id] ?? 0) + 1
    if (ingredients.length !== 3 || Object.entries(needed).some(([id, n]) => (inventory.items[id] ?? 0) < n))
      return { kind: 'empty' }
    const recipe = matchRecipe(ingredients)
    if (!recipe) {
      for (const [id, n] of Object.entries(needed))
        inventory.remove(id, n)
      return { kind: 'mush' }
    }
    known.value = { ...known.value, [recipe.result]: true }
    if (owns(recipe.result))
      return { kind: 'owned', item: recipe.result }
    const cost = Object.entries(recipeCost(recipe.ingredients))
    if (cost.some(([id, n]) => (inventory.items[id] ?? 0) < n))
      return { kind: 'short', item: recipe.result }
    for (const [id, n] of cost)
      inventory.remove(id, n)
    inventory.add(recipe.result)
    notifyAchievement({ type: 'tally', key: 'craft' })
    return { kind: 'crafted', item: recipe.result }
  }

  function reset() {
    known.value = {}
  }

  return { known, owns, craft, reset }
}, {
  persist: true,
})
