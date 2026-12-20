import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { fantomanus } from '../src/data/shlagemons/01-05/fantomanus'
import { jeunebelette } from '../src/data/shlagemons/01-05/jeunebelette'
import { rouxPasCool } from '../src/data/shlagemons/01-05/rouxPasCool'
import { sacdepates } from '../src/data/shlagemons/01-05/sacdepates'
import { notifyAchievement, useAchievementsStore } from '../src/stores/achievements'
import { useAnomalyStore } from '../src/stores/anomaly'
import { useGameStore } from '../src/stores/game'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { useZoneProgressStore } from '../src/stores/zoneProgress'

describe('achievements', () => {
  it('unlocks win and money achievements', async () => {
    setActivePinia(createPinia())
    const achievements = useAchievementsStore()
    const game = useGameStore()
    notifyAchievement({ type: 'battle-win', stronger: false })
    game.addShlagidolar(200)
    await nextTick()
    expect(achievements.unlockedList.some(a => a.id === 'win-1')).toBe(true)
    expect(achievements.unlockedList.some(a => a.id === 'money-100')).toBe(true)
  })

  it('unlocks zone achievements', async () => {
    setActivePinia(createPinia())
    const achievements = useAchievementsStore()
    const dex = useShlagedexStore()
    const progress = useZoneProgressStore()

    dex.createShlagemon(sacdepates)
    dex.createShlagemon(rouxPasCool)
    dex.createShlagemon(fantomanus)
    dex.createShlagemon(jeunebelette)
    await nextTick()
    expect(achievements.unlockedList.some(a => a.id === 'zone-plaine-kekette-complete')).toBe(true)

    for (let i = 0; i < 10; i++)
      progress.addWin('plaine-kekette')
    await nextTick()
    expect(achievements.unlockedList.some(a => a.id === 'zone-plaine-kekette-win-10')).toBe(true)
  })

  it('unlocks zone shiny and rarity achievements', async () => {
    setActivePinia(createPinia())
    const achievements = useAchievementsStore()
    const dex = useShlagedexStore()

    const mons = [
      sacdepates,
      rouxPasCool,
      fantomanus,
      jeunebelette,
    ]
    const created = mons.map(base => dex.createShlagemon(base, true))
    created.forEach(mon => mon.rarity = 100)
    await nextTick()

    expect(achievements.unlockedList.some(a => a.id === 'zone-plaine-kekette-shiny')).toBe(true)
    expect(achievements.unlockedList.some(a => a.id === 'zone-plaine-kekette-rarity-100')).toBe(true)
  })

  it('cache les succès ultra shiny et rareté 200 avant l\'anomalie', async () => {
    setActivePinia(createPinia())
    const achievements = useAchievementsStore()
    const anomaly = useAnomalyStore()
    const dex = useShlagedexStore()
    const mon = dex.createShlagemon(sacdepates)
    mon.ultraUnlocked = true
    mon.rarity = 200
    await nextTick()
    expect(achievements.list.some(a => a.id === 'ultra-1')).toBe(true)
    anomaly.reset()
    const visibleBefore = achievements.list.filter(a => !a.achieved && a.id.startsWith('ultra')).length
    expect(visibleBefore).toBe(0)
    expect(achievements.list.some(a => a.id === 'zone-plaine-kekette-ultra')).toBe(false)
    anomaly.activate()
    expect(achievements.list.some(a => a.id === 'zone-plaine-kekette-ultra')).toBe(true)
    expect(achievements.list.some(a => a.id === 'rarity200-10')).toBe(true)
  })
})
