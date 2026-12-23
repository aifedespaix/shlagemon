import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { allItems } from '../src/data/items'
import { craftablePotions, fusionOf, matchRecipe, recipes } from '../src/data/workbench'
import { useGameStore } from '../src/stores/game'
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
    expect(useWorkbenchStore().craft(['attack-potion', 'attack-potion', 'defense-potion']).kind).toBe('empty')
    inventory.add('defense-potion', 1)
    expect(useWorkbenchStore().craft(['attack-potion', 'attack-potion', 'defense-potion']).kind).toBe('mush')
    expect(inventory.items['attack-potion']).toBe(2)
    expect(inventory.items['defense-potion']).toBeUndefined()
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

  it('trois identiques fondent en une du palier au-dessus, contre des frais', () => {
    const inventory = useInventoryStore()
    const workbench = useWorkbenchStore()
    const game = useGameStore()
    inventory.add('attack-potion', 7)
    expect(workbench.craft(['attack-potion', 'attack-potion', 'attack-potion']).kind).toBe('broke')
    expect(inventory.items['attack-potion']).toBe(7)
    game.addShlagidolar(1000)
    expect(workbench.fuse('attack-potion', 2).kind).toBe('fused')
    expect(inventory.items['attack-potion']).toBe(1)
    expect(inventory.items['super-attack-potion']).toBe(2)
    expect(game.shlagidolar).toBe(400)
  })

  it('une hyper ne fond pas et rien n\'est perdu', () => {
    const inventory = useInventoryStore()
    inventory.add('hyper-xp-potion', 3)
    expect(useWorkbenchStore().fuse('hyper-xp-potion').kind).toBe('top')
    expect(inventory.items['hyper-xp-potion']).toBe(3)
  })

  it('aucune fusion ne permet de gagner de l\'argent en revendant', () => {
    const price = (id: string) => (allItems.find(i => i.id === id) as { price?: number }).price!
    for (const id of craftablePotions) {
      const fusion = fusionOf(id)
      if (fusion)
        expect(3 * price(id) + fusion.fee).toBeGreaterThanOrEqual(Math.floor(price(fusion.to) / 2))
    }
  })
})
