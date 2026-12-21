import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { useBattleCore } from '../src/composables/useBattleCore'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useBattleStore } from '../src/stores/battle'
import { useEvolutionStore } from '../src/stores/evolution'
import { useShlagedexStore } from '../src/stores/shlagedex'

function setup() {
  setActivePinia(createPinia())
  const dex = useShlagedexStore()
  dex.setActiveShlagemon(dex.createShlagemon(carapouffe))
  const core = useBattleCore({
    createEnemy: () => dex.createShlagemon(carapouffe),
  })
  return { core, dex }
}

describe('capture et combat ne se chevauchent pas', () => {
  it('un démarrage différé par une évolution est annulé quand la capture arrête le combat', async () => {
    const { core } = setup()
    const evolution = useEvolutionStore()
    evolution.scene = { } as never
    core.startBattle()
    expect(core.battleActive.value).toBe(false)
    // La ball est lancée : le combat est arrêté.
    core.stopBattle()
    evolution.scene = null
    await new Promise(r => setTimeout(r, 0))
    expect(core.battleActive.value).toBe(false)
  })

  it('aucun combat ne démarre pendant une capture, il attend le verdict', async () => {
    const { core } = setup()
    const battle = useBattleStore()
    battle.captureBusy = true
    core.startBattle()
    expect(core.battleActive.value).toBe(false)
    battle.captureBusy = false
    await new Promise(r => setTimeout(r, 0))
    expect(core.battleActive.value).toBe(true)
  })
})
