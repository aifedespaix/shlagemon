import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import TrainerBattle from '../src/components/battle/Trainer.vue'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { useTrainerBattleStore } from '../src/stores/trainerBattle'
import { useZoneStore } from '../src/stores/zone'
import { useZoneProgressStore } from '../src/stores/zoneProgress'

describe('king fight start', () => {
  it('starts a king fight with the chosen Shlagémon at full health', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)

    const dex = useShlagedexStore()
    const trainerStore = useTrainerBattleStore()
    const zone = useZoneStore()
    useZoneProgressStore() // initialize store used by component

    zone.setZone('plaine-kekette')
    const player = dex.createShlagemon(carapouffe)
    dex.setActiveShlagemon(player)

    trainerStore.setQueue([
      {
        id: 'king-test',
        character: { id: 'test', name: 'Test', gender: 'male' },
        dialogBefore: '',
        dialogAfter: '',
        reward: 1,
        shlagemons: [
          { baseId: carapouffe.id, level: 1 },
          { baseId: carapouffe.id, level: 1 },
        ],
      },
    ])

    const wrapper = mount(TrainerBattle, {
      global: {
        plugins: [pinia],
        stubs: [
          'BattleRound',
          'BattleHeader',
          'CharacterImage',
          'Button',
          'ImageByBackground',
        ],
      },
    })

    const other = dex.createShlagemon(carapouffe)
    other.hpCurrent = 1
    dex.setActiveShlagemon(other)
    wrapper.vm.startFight()
    expect(other.hpCurrent).toBe(dex.maxHp(other))
  })
})
