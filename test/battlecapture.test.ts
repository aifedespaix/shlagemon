import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import BattleCapture from '../src/components/battle/Capture.vue'
import { shlageball } from '../src/data/items/shlageball'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useBallStore } from '../src/stores/ball'
import { useInventoryStore } from '../src/stores/inventory'
import { usePlayerStore } from '../src/stores/player'
import { useShlagedexStore } from '../src/stores/shlagedex'
import * as captureUtils from '../src/utils/capture'
import { createDexShlagemon } from '../src/utils/dexFactory'

describe('battleCapture', () => {
  it('updates store on successful capture', async () => {
    vi.useFakeTimers()
    const pinia = createPinia()
    setActivePinia(pinia)
    const dex = useShlagedexStore()
    const ball = useBallStore()
    const inventory = useInventoryStore()
    const player = usePlayerStore()

    ball.current = shlageball.id
    inventory.add(shlageball.id)
    player.captureLevelCap = 100

    const enemy = createDexShlagemon(carapouffe)
    const captureSpy = vi.spyOn(dex, 'captureEnemy')
    vi.spyOn(captureUtils, 'rollCapture').mockReturnValue(true)

    const wrapper = mount(BattleCapture, {
      props: {
        enemy,
        enemyHp: enemy.hp,
        playerHp: 100,
        stopBattle: vi.fn(),
      },
      global: {
        plugins: [pinia],
        stubs: ['ImageByBackground', 'ShlagemonImage'],
        directives: {
          tooltip: () => {},
        },
      },
    })

    await wrapper.get('button.cap-ext').trigger('click')
    await vi.advanceTimersByTimeAsync(3000)
    expect(captureSpy).toHaveBeenCalledWith(enemy)
    expect(dex.shlagemons.some(m => m.base.id === enemy.base.id)).toBe(true)
    vi.useRealTimers()
  })

  it('ignores repeated clicks while a capture is already running', async () => {
    vi.useFakeTimers()
    const pinia = createPinia()
    setActivePinia(pinia)
    const ball = useBallStore()
    const inventory = useInventoryStore()
    const player = usePlayerStore()

    ball.current = shlageball.id
    inventory.add(shlageball.id, 3)
    player.captureLevelCap = 100

    const enemy = createDexShlagemon(carapouffe)
    vi.spyOn(captureUtils, 'rollCapture').mockReturnValue(false)
    const stopBattle = vi.fn()

    const wrapper = mount(BattleCapture, {
      props: {
        enemy,
        enemyHp: enemy.hp,
        playerHp: 100,
        stopBattle,
      },
      global: {
        plugins: [pinia],
        stubs: ['ImageByBackground', 'ShlagemonImage'],
        directives: {
          tooltip: () => {},
        },
      },
    })

    await wrapper.get('button.cap-ext').trigger('click')
    await wrapper.get('button.cap-ext').trigger('click')
    ;(wrapper.vm as unknown as { open: () => void }).open()

    expect(inventory.items[shlageball.id]).toBe(2)
    expect(stopBattle).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(5000)
    vi.useRealTimers()
  })
})
