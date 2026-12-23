import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import BattleRound from '../src/components/battle/Round.vue'
import { spaceCroa } from '../src/data/items/wearables/spaceCroa'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { salamiches } from '../src/data/shlagemons/salamiches'
import { useInventoryStore } from '../src/stores/inventory'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { applyCurrentStats, applyStats, createDexShlagemon } from '../src/utils/dexFactory'

describe('croa de l\'espace face à un ennemi qui tomberait en un coup', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('laisse le combat se jouer, sans K.O., puis capture à 1 PV', async () => {
    vi.useFakeTimers()
    const pinia = createPinia()
    setActivePinia(pinia)
    const dex = useShlagedexStore()
    const inventory = useInventoryStore()
    inventory.add(spaceCroa.id)
    inventory.add('shlageball', 50)
    const player = dex.createShlagemon(carapouffe)
    player.lvl = 150
    applyStats(player)
    applyCurrentStats(player)
    dex.setActiveShlagemon(player)
    const enemy = createDexShlagemon(salamiches, false, 1, 1, 1)
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const wrapper = mount(BattleRound, {
      props: { player, enemy },
      global: {
        plugins: [pinia],
        stubs: {
          BattleAttackCursor: true,
          BattleToast: true,
          ShlagemonXpBar: true,
          DiseaseBadge: true,
          InventoryWearableItemIcon: true,
          ShlagemonImage: true,
          ShlagemonType: true,
          UiProgressBar: true,
          BattleShlagemon: { template: '<div />' },
        },
        directives: {
          tooltip: () => {},
        },
      },
    })
    await nextTick()
    expect(enemy.hpCurrent).toBe(enemy.hp)
    for (let i = 0; i < 100; i++)
      await vi.advanceTimersByTimeAsync(100)
    expect(wrapper.emitted('end')).toBeUndefined()
    expect(dex.shlagemons.some(m => m.base.id === salamiches.id)).toBe(true)
    wrapper.unmount()
  })

  it('laisse le combat normal, PV intacts, sans balle adaptée au niveau', async () => {
    vi.useFakeTimers()
    const pinia = createPinia()
    setActivePinia(pinia)
    const dex = useShlagedexStore()
    const inventory = useInventoryStore()
    inventory.add(spaceCroa.id)
    inventory.add('shlageball', 50)
    const player = dex.createShlagemon(carapouffe)
    player.lvl = 1
    applyStats(player)
    applyCurrentStats(player)
    dex.setActiveShlagemon(player)
    const enemy = createDexShlagemon(salamiches, false, 160, 1, 1)
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const wrapper = mount(BattleRound, {
      props: { player, enemy },
      global: {
        plugins: [pinia],
        stubs: {
          BattleAttackCursor: true,
          BattleToast: true,
          ShlagemonXpBar: true,
          DiseaseBadge: true,
          InventoryWearableItemIcon: true,
          ShlagemonImage: true,
          ShlagemonType: true,
          UiProgressBar: true,
          BattleShlagemon: { template: '<div />' },
        },
        directives: {
          tooltip: () => {},
        },
      },
    })
    await nextTick()
    await vi.advanceTimersByTimeAsync(800)
    // Au-dessus du niveau 150 il faut une Master : le Croa n'affaiblit pas un ennemi qu'il ne peut pas viser.
    expect(enemy.hpCurrent).toBeGreaterThan(1)
    expect(inventory.items.shlageball).toBe(50)
    wrapper.unmount()
  })
})
