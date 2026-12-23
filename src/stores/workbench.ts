import { defineStore } from 'pinia'
import { FUSION_SIZE, fusionOf, matchRecipe, recipeCost } from '~/data/workbench'

export type CraftOutcome
  = | { kind: 'crafted', item: string }
    | { kind: 'owned', item: string }
    | { kind: 'short', item: string }
    | { kind: 'mush' }
    | { kind: 'fused', item: string, qty: number }
    | { kind: 'broke', item: string }
    | { kind: 'top', item: string }
    | { kind: 'empty' }

/** L'Établi : bricoler les potions en surplus, et retenir les recettes trouvées. */
export const useWorkbenchStore = defineStore('workbench', () => {
  /** Objets dont la recette est connue. */
  const known = ref<Record<string, true>>({})

  function owns(itemId: string): boolean {
    return !!useInventoryStore().items[itemId]
      || useShlagedexStore().shlagemons.some(m => m.heldItemId === itemId)
  }

  /** Nombre de fusions que permettent le stock et la bourse. */
  function fusable(id: string): number {
    const fusion = fusionOf(id)
    if (!fusion)
      return 0
    const byStock = Math.floor((useInventoryStore().items[id] ?? 0) / FUSION_SIZE)
    const byMoney = fusion.fee
      ? Math.floor(useGameStore().shlagidolar / fusion.fee)
      : byStock
    return Math.min(byStock, byMoney)
  }

  /** Fond trois potions identiques en une du palier au-dessus, `times` fois. */
  function fuse(id: string, times = 1): CraftOutcome {
    const inventory = useInventoryStore()
    const fusion = fusionOf(id)
    if (!fusion)
      return { kind: 'top', item: id }
    if (times < 1 || (inventory.items[id] ?? 0) < FUSION_SIZE * times)
      return { kind: 'empty' }
    if (fusable(id) < times)
      return { kind: 'broke', item: fusion.to }
    useGameStore().addShlagidolar(-fusion.fee * times, { source: 'shop' })
    inventory.remove(id, FUSION_SIZE * times)
    inventory.add(fusion.to, times)
    return { kind: 'fused', item: fusion.to, qty: times }
  }

  /**
   * Essaie trois potions. Trois identiques fusionnent. Un raté en consomme une de chaque ; une recette
   * trouvée sans assez de stock est retenue sans rien consommer.
   */
  function craft(ingredients: readonly string[]): CraftOutcome {
    const inventory = useInventoryStore()
    const needed: Record<string, number> = {}
    for (const id of ingredients)
      needed[id] = (needed[id] ?? 0) + 1
    if (ingredients.length !== 3 || Object.entries(needed).some(([id, n]) => (inventory.items[id] ?? 0) < n))
      return { kind: 'empty' }
    if (Object.keys(needed).length === 1)
      return fuse(ingredients[0])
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

  return {
    known,
    owns,
    fusable,
    fuse,
    craft,
    reset,
  }
}, {
  persist: true,
})
