import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { allItems } from '../src/data/items'
import { craftablePotions, matchRecipe, recipes } from '../src/data/workbench'
import { useInventoryStore } from '../src/stores/inventory'
import { useWorkbenchStore } from '../src/stores/workbench'

describe('établi', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('les recettes ne citent que des objets qui existent', () => {
    const ids = new Set(allItems.map(i => i.id))
    for (const recipe of recipes) {
      expect(ids.has(recipe.result)).toBe(true)
      for (const id of recipe.ingredients) {
        expect(ids.has(id)).toBe(true)
        expect(craftablePotions).toContain(id)
      }
    }
  })

  it('l\'ordre des potions ne compte pas', () => {
    expect(matchRecipe([...recipes[0].ingredients].reverse())).toBe(recipes[0])
  })

  it('un raté consomme une potion de chaque', () => {
    const inventory = useInventoryStore()
    inventory.add('attack-potion', 4)
    expect(useWorkbenchStore().craft(['attack-potion', 'attack-potion', 'attack-potion']).kind).toBe('mush')
    expect(inventory.items['attack-potion']).toBe(1)
  })

  it('retient la recette sans rien prendre quand le stock est court, puis fabrique une seule fois', () => {
    const inventory = useInventoryStore()
    const workbench = useWorkbenchStore()
    const { ingredients, result } = recipes[0]
    inventory.add('super-attack-potion', 2)
    inventory.add('super-vitality-potion', 1)
    expect(workbench.craft(ingredients).kind).toBe('short')
    expect(inventory.items['super-attack-potion']).toBe(2)
    expect(workbench.known[result]).toBe(true)
    inventory.add('super-attack-potion', 18)
    inventory.add('super-vitality-potion', 9)
    expect(workbench.craft(ingredients).kind).toBe('crafted')
    expect(inventory.items[result]).toBe(1)
    expect(inventory.items['super-attack-potion']).toBe(10)
    expect(workbench.craft(ingredients).kind).toBe('owned')
  })
})
