import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import Round from '../src/components/battle/Round.vue'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useShlagedexStore } from '../src/stores/shlagedex'

const attack = vi.fn()
const cursorClicked = ref(false)

vi.mock('../src/composables/useBattleCore', () => ({
  useBattleCore: () => ({
    playerHp: ref(10),
    enemyHp: ref(10),
    flashPlayer: ref(false),
    flashEnemy: ref(false),
    playerFainted: ref(false),
    enemyFainted: ref(false),
    showAttackCursor: ref(false),
    cursorX: ref(0),
    cursorY: ref(0),
    cursorClicked,
    playerAttackKey: ref(0),
    enemyAttackKey: ref(0),
    battleActive: ref(true),
    playerEffect: ref(null),
    enemyEffect: ref(null),
    playerVariant: ref(''),
    enemyVariant: ref(''),
    startBattle: vi.fn(),
    stopBattle: vi.fn(),
    attack,
  }),
}))

function mountRound() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const dex = useShlagedexStore()
  const player = dex.createShlagemon(carapouffe)
  const enemy = dex.createShlagemon(carapouffe)
  return mount(Round, {
    props: {
      player,
      enemy,
      captureEnabled: false,
      showXpBar: false,
    },
    global: {
      plugins: [pinia],
      stubs: {
        BattleAttackCursor: true,
        BattleToast: true,
        ShlagemonXpBar: true,
        BattleShlagemon: { template: '<div />' },
      },
      directives: {
        tooltip: () => {},
      },
    },
  })
}

describe('round click attacks', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    attack.mockClear()
    cursorClicked.value = false
  })
  afterEach(() => vi.useRealTimers())

  it('limits rapid clicks to one hit per window without losing the last one', async () => {
    const wrapper = mountRound()
    const enemySide = wrapper.findAll('div.relative.h-full.w-full.flex-1').at(-1)!

    await enemySide.trigger('click')
    await enemySide.trigger('click')
    await enemySide.trigger('click')
    expect(attack).toHaveBeenCalledTimes(1)

    // The clicks made inside the window are merged into one delayed hit.
    await vi.advanceTimersByTimeAsync(250)
    expect(attack).toHaveBeenCalledTimes(2)

    await vi.advanceTimersByTimeAsync(250)
    await enemySide.trigger('click')
    expect(attack).toHaveBeenCalledTimes(3)
    wrapper.unmount()
  })

  it('releases the click feedback shortly after each click', async () => {
    const wrapper = mountRound()
    const enemySide = wrapper.findAll('div.relative.h-full.w-full.flex-1').at(-1)!

    await enemySide.trigger('click')
    expect(cursorClicked.value).toBe(true)
    await vi.advanceTimersByTimeAsync(150)
    expect(cursorClicked.value).toBe(false)
    wrapper.unmount()
  })
})
