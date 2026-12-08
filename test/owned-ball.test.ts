import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import BattleInfoCard from '../src/components/battle/InfoCard.vue'
import BattleRound from '../src/components/battle/Round.vue'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useMainPanelStore } from '../src/stores/mainPanel'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { useZoneStore } from '../src/stores/zone'

describe('battle round enemy owned indicator', () => {
  it('flags the enemy card as owned when the species is already captured', async () => {
    vi.useFakeTimers()
    const pinia = createPinia()
    setActivePinia(pinia)
    const dex = useShlagedexStore()
    const zone = useZoneStore()
    const panel = useMainPanelStore()
    zone.setZone('plaine-kekette')
    await nextTick()
    panel.current = 'trainerBattle'
    const captured = dex.createShlagemon(carapouffe)
    captured.rarity = 100
    captured.isShiny = true
    dex.addShlagemon(captured)
    const player = dex.createShlagemon(carapouffe)
    dex.setActiveShlagemon(player)
    const enemy = dex.createShlagemon(carapouffe)
    const wrapper = mount(BattleRound, {
      props: { player, enemy },
      global: {
        plugins: [pinia],
        stubs: {
          BattleAttackCursor: true,
          BattleToast: true,
          ShlagemonXpBar: true,
          EffectBadge: true,
          DiseaseBadge: true,
          InventoryWearableItemIcon: true,
          ShlagemonImage: true,
          ShlagemonType: true,
          UiProgressBar: true,
        },
        directives: {
          tooltip: () => {},
        },
      },
    })
    await nextTick()
    const enemyCard = wrapper.findAllComponents(BattleInfoCard).find(c => c.props('side') === 'enemy')!
    expect(enemyCard.props('ownership')).toMatchObject({ owned: true, shiny: true, rarity: 100 })
    expect(enemyCard.props('statusLabel')).toBeFalsy()
    wrapper.unmount()
    vi.useRealTimers()
  })
})
