import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { allItems } from '../src/data/items'
import { craftGear } from '../src/data/items/wearables/craftGear'
import { craftablePotions, craftParts, fusionOf, matchRecipe, recipes, UPGRADE_COST, upgrades } from '../src/data/workbench'
import { useGameStore } from '../src/stores/game'
import { useInventoryStore } from '../src/stores/inventory'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { useStatsStore } from '../src/stores/stats'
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
        expect([
          ...craftablePotions,
          ...craftParts,
        ]).toContain(id)
      }
    }
  })

  it('le matos fabriqué dépasse 50 % et ne s\'obtient qu\'à l\'Établi', () => {
    for (const item of craftGear) {
      expect(item.percent).toBeGreaterThan(50)
      expect('price' in item).toBe(false)
      expect(recipes.some(r => r.result === item.id && r.grade)).toBe(true)
    }
  })

  it('un raté ne mange jamais le matos, et un chef-d\'œuvre consomme ses pièces', () => {
    const inventory = useInventoryStore()
    inventory.add('nail-bat')
    inventory.add('attack-amulet')
    inventory.add('hyper-defense-potion', 1)
    expect(useWorkbenchStore().craft(['nail-bat', 'attack-amulet', 'hyper-defense-potion']).kind).toBe('mush')
    expect(inventory.items['nail-bat']).toBe(1)
    expect(inventory.items['attack-amulet']).toBe(1)
    inventory.add('hyper-attack-potion', 10)
    expect(useWorkbenchStore().craft(['hyper-attack-potion', 'attack-amulet', 'nail-bat']).kind).toBe('crafted')
    expect(inventory.items['nail-bat']).toBeUndefined()
    expect(inventory.items['hyper-attack-potion']).toBeUndefined()
    expect(inventory.items['cofounder-bat']).toBe(1)
  })

  it('l\'ordre des potions ne compte pas', () => {
    expect(matchRecipe([...recipes[0].ingredients].reverse())).toBe(recipes[0])
  })

  it('un raté consomme les trois potions et laisse une Bouillie', () => {
    const inventory = useInventoryStore()
    inventory.add('attack-potion', 4)
    expect(useWorkbenchStore().craft(['attack-potion', 'attack-potion', 'xp-potion']).kind).toBe('empty')
    inventory.add('hyper-xp-potion', 1)
    expect(useWorkbenchStore().craft(['attack-potion', 'attack-potion', 'hyper-xp-potion']).kind).toBe('mush')
    expect(inventory.items['attack-potion']).toBe(2)
    expect(inventory.items['hyper-xp-potion']).toBeUndefined()
    expect(inventory.items.bouillie).toBe(1)
  })

  it('retient la recette sans rien prendre quand le stock est court, puis fabrique le matos une seule fois', () => {
    const inventory = useInventoryStore()
    const workbench = useWorkbenchStore()
    const { ingredients, result } = recipes[0]
    inventory.add('super-attack-potion', 2)
    inventory.add('super-vitality-potion', 1)
    expect(workbench.craft(ingredients).kind).toBe('short')
    expect(inventory.items['super-attack-potion']).toBe(2)
    expect(workbench.known[result]).toBe(true)
    expect(workbench.done(result)).toBe(false)
    inventory.add('super-attack-potion', 18)
    inventory.add('super-vitality-potion', 9)
    expect(workbench.craft(ingredients).kind).toBe('crafted')
    expect(inventory.items[result]).toBe(1)
    expect(inventory.items['super-attack-potion']).toBe(10)
    expect(workbench.done(result)).toBe(true)
    expect(workbench.craft(ingredients).kind).toBe('owned')
  })

  it('un cocktail se refait à volonté, et un verre donne deux effets', () => {
    const inventory = useInventoryStore()
    const workbench = useWorkbenchStore()
    const recipe = recipes.find(r => r.result === 'cocktail-jaja')!
    inventory.add('attack-potion', 4)
    inventory.add('xp-potion', 2)
    expect(workbench.craft(recipe.ingredients).kind).toBe('crafted')
    expect(workbench.craft(recipe.ingredients).kind).toBe('crafted')
    expect(inventory.items['cocktail-jaja']).toBe(2)
    inventory.useItem('cocktail-jaja')
    expect(useShlagedexStore().effects.map(e => e.type).sort()).toEqual(['attack', 'xp'])
    expect(inventory.items['cocktail-jaja']).toBe(1)
  })

  it('deux énigmes n\'ont jamais la même solution', () => {
    const keys = recipes.map(r => [...r.ingredients].sort().join('+'))
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('un anneau du sac monte d\'un cran contre des potions de sa stat', () => {
    const inventory = useInventoryStore()
    const workbench = useWorkbenchStore()
    const step = upgrades[0]
    inventory.add(step.from)
    expect(workbench.upgrade(step).kind).toBe('empty')
    inventory.add(step.potion, UPGRADE_COST)
    expect(workbench.upgrade(step).kind).toBe('crafted')
    expect(inventory.items[step.from]).toBeUndefined()
    expect(inventory.items[step.to]).toBe(1)
  })

  it('les améliorations ne citent que des objets qui existent', () => {
    const ids = new Set<string>(allItems.map(i => i.id))
    for (const step of upgrades)
      expect([step.from, step.to, step.potion].filter(id => !ids.has(id))).toEqual([])
  })

  it('trois identiques fondent en une du palier au-dessus, contre des frais', () => {
    const inventory = useInventoryStore()
    const workbench = useWorkbenchStore()
    const game = useGameStore()
    inventory.add('attack-potion', 7)
    expect(workbench.craft(['attack-potion', 'attack-potion', 'attack-potion']).kind).toBe('identical')
    expect(workbench.fuse('attack-potion').kind).toBe('broke')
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

  it('annule une fonte : potions et frais reviennent, sans compter de gain, et pas après usage', () => {
    const inventory = useInventoryStore()
    const game = useGameStore()
    const workbench = useWorkbenchStore()
    inventory.add('attack-potion', 6)
    game.addShlagidolar(1000)
    const stats = useStatsStore()
    const earned = stats.dollarsEarned
    expect(workbench.fuse('attack-potion', 2).kind).toBe('fused')
    expect(workbench.unfuse('attack-potion', 2)).toBe(true)
    expect(inventory.items['attack-potion']).toBe(6)
    expect(inventory.items['super-attack-potion']).toBeUndefined()
    expect(game.shlagidolar).toBe(1000)
    expect(stats.dollarsEarned).toBe(earned)
    expect(stats.dollarsSpent).toBe(0)
    workbench.fuse('attack-potion', 1)
    inventory.remove('super-attack-potion')
    expect(workbench.unfuse('attack-potion', 1)).toBe(false)
    expect(inventory.items['attack-potion']).toBe(3)
  })
})
