import type { Upgrade } from '~/data/workbench'
import { defineStore } from 'pinia'
import { allItems } from '~/data/items'
import { bouillie } from '~/data/items/cocktails'
import { THROW_BATCH } from '~/data/items/throwables'
import { FUSION_SIZE, fusionOf, matchRecipe, recipeCost, recipes, throwableFrom, UPGRADE_COST } from '~/data/workbench'

export type CraftOutcome
  = | { kind: 'crafted', item: string }
    | { kind: 'owned', item: string }
    | { kind: 'short', item: string }
    | { kind: 'fused', item: string, qty: number }
    | { kind: 'broke', item: string }
    | { kind: 'forged', item: string, qty: number }
    | { kind: 'top', item: string }
    | { kind: 'mush' }
    | { kind: 'identical' }
    | { kind: 'empty' }

/** L'Établi : bricoler les potions en surplus, et retenir les énigmes résolues. */
export const useWorkbenchStore = defineStore('workbench', () => {
  /** Résultats dont la recette est connue. */
  const known = ref<Record<string, true>>({})
  /** Résultats fabriqués au moins une fois. */
  const made = ref<Record<string, true>>({})

  /** Elizabeth a déjà raconté sa vie. */
  const met = ref(false)
  function meet() {
    met.value = true
  }

  function owns(itemId: string): boolean {
    return !!useInventoryStore().items[itemId]
      || useShlagedexStore().shlagemons.some(m => m.heldItemId === itemId)
  }

  /** Énigme validée : le cocktail a été fait, le matos est là. */
  function done(itemId: string): boolean {
    const gear = recipes.some(r => r.result === itemId && r.kind === 'gear')
    return !!made.value[itemId] || (gear && owns(itemId))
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
    notifyAchievement({ type: 'tally', key: 'fuse', n: times })
    return { kind: 'fused', item: fusion.to, qty: times }
  }

  /**
   * Défait une fonte : les potions et les frais reviennent. Impossible si la
   * potion obtenue a déjà servi.
   */
  function unfuse(id: string, times: number): boolean {
    const inventory = useInventoryStore()
    const fusion = fusionOf(id)
    if (!fusion || times < 1 || (inventory.items[fusion.to] ?? 0) < times)
      return false
    inventory.remove(fusion.to, times)
    inventory.add(id, FUSION_SIZE * times)
    useGameStore().refundShlagidolar(fusion.fee * times, { source: 'shop' })
    // Sinon fondre et annuler en boucle ferait monter les succès.
    notifyAchievement({ type: 'tally', key: 'fuse', n: -times })
    return true
  }

  /** Trois potions hyper identiques donnent une poignée d'objets à lancer. */
  function forge(id: string, times = 1): CraftOutcome {
    const inventory = useInventoryStore()
    const item = throwableFrom(id)
    if (!item || times < 1 || (inventory.items[id] ?? 0) < FUSION_SIZE * times)
      return { kind: 'empty' }
    inventory.remove(id, FUSION_SIZE * times)
    inventory.add(item, THROW_BATCH * times)
    made.value = { ...made.value, [item]: true }
    notifyAchievement({ type: 'tally', key: 'forge', n: times })
    return { kind: 'forged', item, qty: THROW_BATCH * times }
  }

  /** Coule des potions dans un anneau du sac pour le monter d'un cran. */
  function upgrade({ from, to, potion }: Upgrade): CraftOutcome {
    const inventory = useInventoryStore()
    if (owns(to))
      return { kind: 'owned', item: to }
    if (!inventory.items[from] || (inventory.items[potion] ?? 0) < UPGRADE_COST)
      return { kind: 'empty' }
    inventory.remove(from)
    inventory.remove(potion, UPGRADE_COST)
    inventory.add(to)
    // Fabriqué une fois : il peut désormais tomber des boîtes.
    made.value = { ...made.value, [to]: true }
    notifyAchievement({ type: 'tally', key: 'ringup' })
    return { kind: 'crafted', item: to }
  }

  /**
   * Essaie trois potions sur une énigme. Un raté en consomme une de chaque et
   * laisse une Bouillie ; une recette trouvée sans assez de stock est retenue
   * sans rien consommer. Trois identiques ne sont jamais une recette.
   */
  function craft(ingredients: readonly string[]): CraftOutcome {
    const inventory = useInventoryStore()
    const needed: Record<string, number> = {}
    for (const id of ingredients)
      needed[id] = (needed[id] ?? 0) + 1
    if (ingredients.length !== 3 || Object.entries(needed).some(([id, n]) => (inventory.items[id] ?? 0) < n))
      return { kind: 'empty' }
    if (Object.keys(needed).length === 1)
      return { kind: 'identical' }
    const recipe = matchRecipe(ingredients)
    if (!recipe) {
      // Un raté avale les potions et les verres, jamais le matos.
      for (const [id, n] of Object.entries(needed)) {
        if (!allItems.some(i => i.id === id && 'wearable' in i && i.wearable))
          inventory.remove(id, n)
      }
      inventory.add(bouillie.id)
      return { kind: 'mush' }
    }
    known.value = { ...known.value, [recipe.result]: true }
    if (recipe.kind === 'gear' && owns(recipe.result))
      return { kind: 'owned', item: recipe.result }
    const cost = Object.entries(recipeCost(recipe))
    if (cost.some(([id, n]) => (inventory.items[id] ?? 0) < n))
      return { kind: 'short', item: recipe.result }
    for (const [id, n] of cost)
      inventory.remove(id, n)
    inventory.add(recipe.result)
    // Le succès compte les énigmes résolues, pas les verres resservis.
    if (!made.value[recipe.result]) {
      made.value = { ...made.value, [recipe.result]: true }
      notifyAchievement({ type: 'tally', key: 'craft' })
    }
    return { kind: 'crafted', item: recipe.result }
  }

  function reset() {
    known.value = {}
    made.value = {}
    met.value = false
  }

  return {
    known,
    made,
    met,
    meet,
    owns,
    done,
    fusable,
    fuse,
    unfuse,
    forge,
    upgrade,
    craft,
    reset,
  }
}, {
  persist: true,
})
