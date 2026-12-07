import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import BattleCapture from '../src/components/battle/Capture.vue'
import { shlageball } from '../src/data/items/shlageball'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useBallStore } from '../src/stores/ball'
import { useInventoryStore } from '../src/stores/inventory'
import { usePlayerStore } from '../src/stores/player'
import { useShlagedexStore } from '../src/stores/shlagedex'
import * as captureUtils from '../src/utils/capture'
import { createDexShlagemon } from '../src/utils/dexFactory'

function setup(chance: number, hpRatio = 1) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const ball = useBallStore()
  const inventory = useInventoryStore()
  ball.current = shlageball.id
  inventory.add(shlageball.id)
  const enemy = createDexShlagemon(carapouffe)
  // Le dex tire shiny et rareté au hasard : on fige l'ennemi pour un test déterministe.
  enemy.isShiny = false
  enemy.rarity = 1
  const hp = Math.max(1, Math.floor(useShlagedexStore().maxHp(enemy) * hpRatio))
  vi.spyOn(captureUtils, 'getTotalCaptureChance').mockReturnValue(chance)
  const i18n = createI18n({
    legacy: false,
    locale: 'en',
    messages: {
      en: {
        components: {
          battle: {
            Capture: {
              noBall: '',
              capture: '',
              cooldown: '',
              ko: '',
              playerKo: '',
              needBadge: '',
              label: {
                go: '',
                weaken: '',
                throw: '',
                noBall: '',
                badge: '',
              },
              reason: { shiny: '', new: '', rarity: '' },
            },
          },
        },
      },
    },
  })

  const wrapper = mount(BattleCapture, {
    props: {
      enemy,
      enemyHp: hp,
      playerHp: 10,
      stopBattle: vi.fn(),
    },
    global: {
      plugins: [pinia, i18n],
      stubs: {
        ImageByBackground: { template: '<div v-bind="$attrs" />' },
      },
      directives: {
        tooltip: () => {},
      },
    },
  })
  return { wrapper, inventory, enemy, pinia }
}

describe('capture button invitation', () => {
  afterEach(() => vi.restoreAllMocks())

  it('invites strongly above 90 % of chance (new species)', () => {
    expect(setup(95).wrapper.get('button.cap-ext').classes()).toContain('inviting')
  })

  it('stays calm at 90 % exactly or below with a healthy enemy', async () => {
    expect(setup(90).wrapper.get('button.cap-ext').classes()).not.toContain('inviting')
    expect(setup(20, 0.5).wrapper.get('button.cap-ext').classes()).not.toContain('inviting')
  })

  it('invites strongly when the enemy is under 10 % HP, even with a low chance', () => {
    expect(setup(20, 0.05).wrapper.get('button.cap-ext').classes()).toContain('inviting')
    expect(setup(20, 0.12).wrapper.get('button.cap-ext').classes()).not.toContain('inviting')
  })

  it('never invites without a ball', async () => {
    const { wrapper, inventory } = setup(95)
    inventory.remove(shlageball.id)
    await nextTick()
    expect(wrapper.get('button.cap-ext').classes()).not.toContain('inviting')
  })

  it('never invites when the capture brings nothing', async () => {
    const { wrapper, enemy, pinia } = setup(95)
    const owned = createDexShlagemon(enemy.base)
    owned.isShiny = false
    owned.rarity = 1
    useShlagedexStore(pinia).shlagemons.push(owned)
    await nextTick()
    expect(wrapper.get('button.cap-ext').classes()).not.toContain('inviting')
  })

  it('shows the chance with a non-breaking space and no wrapping text', () => {
    const { wrapper } = setup(100)
    const chance = wrapper.get('.cap-chance')
    expect(chance.text()).toBe('100\u00A0%')
    expect(chance.text()).not.toMatch(/ %/)
  })

  it('is a plain (primary) button only when it invites strongly', () => {
    expect(setup(95).wrapper.get('button.cap-ext').attributes('data-variant')).toBe('plain')
    expect(setup(20, 0.5).wrapper.get('button.cap-ext').attributes('data-variant')).toBe('tonal')
  })

  it('shows the lock instead of the chance when a badge is required', async () => {
    const { wrapper, enemy, pinia } = setup(50)
    usePlayerStore(pinia).captureLevelCap = enemy.lvl - 1
    await nextTick()
    const button = wrapper.get('button.cap-ext')
    expect(button.classes()).toContain('locked')
    expect(button.attributes('data-tone')).toBe('danger')
    expect(wrapper.find('.cap-chance').exists()).toBe(false)
    expect(wrapper.get('.cap-bar').classes()).toContain('hatch')
  })
})
