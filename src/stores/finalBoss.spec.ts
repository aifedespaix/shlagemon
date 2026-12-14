import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { allShlagemons } from '~/data/shlagemons'
import { createDexShlagemon } from '~/utils/dexFactory'
import { useAnomalyStore } from './anomaly'
import { useFinalBossStore } from './finalBoss'
import { useShlagedexStore } from './shlagedex'

describe('finalBoss store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('starts at 0, heals the team and saves every 25 wins', () => {
    const dex = useShlagedexStore()
    const mon = createDexShlagemon(allShlagemons[0], false, 50)
    dex.shlagemons.push(mon)
    mon.hpCurrent = 1
    const boss = useFinalBossStore()
    boss.begin()
    expect(boss.status).toBe('running')
    expect(boss.total).toBe(allShlagemons.length + 1)
    expect(mon.hpCurrent).toBe(dex.maxHp(mon))
    for (let i = 0; i < 24; i++)
      boss.advance()
    mon.hpCurrent = 5
    boss.markKnockedOut(mon.id)
    boss.advance()
    expect(boss.index).toBe(25)
    expect(boss.isKnockedOut(mon.id)).toBe(false)
    expect(mon.hpCurrent).toBe(dex.maxHp(mon))
  })

  it('goes back to the last checkpoint on defeat', () => {
    const boss = useFinalBossStore()
    boss.begin()
    for (let i = 0; i < 40; i++)
      boss.advance()
    boss.defeat()
    expect(boss.index).toBe(25)
    expect(boss.status).toBe('idle')
    boss.begin()
    expect(boss.index).toBe(25)
  })

  it('wins after Merdant, the last of the queue', () => {
    const boss = useFinalBossStore()
    boss.begin()
    let cleared = false
    while (!cleared)
      cleared = boss.advance()
    expect(boss.status).toBe('won')
    expect(boss.index).toBe(boss.total)
  })
})

describe('anomaly store caps', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('raises the caps and softens the rarity level loss once active', () => {
    const anomaly = useAnomalyStore()
    expect(anomaly.maxLevel).toBe(100)
    expect(anomaly.maxRarity).toBe(100)
    expect(anomaly.levelLossPerRarity).toBe(1)
    anomaly.activate()
    expect(anomaly.maxLevel).toBe(200)
    expect(anomaly.maxRarity).toBe(200)
    expect(anomaly.levelLossPerRarity).toBeLessThan(1)
  })

  it('lets a Shlagémon level past 100 only during the anomaly', async () => {
    const dex = useShlagedexStore()
    const anomaly = useAnomalyStore()
    const legendary = allShlagemons.find(b => b.speciality === 'legendary')!
    const mon = createDexShlagemon(legendary, false, 100)
    dex.shlagemons.push(mon)
    await dex.gainXp(mon, 1e30)
    expect(mon.lvl).toBe(100)
    anomaly.activate()
    await dex.gainXp(mon, 1e30)
    expect(mon.lvl).toBe(200)
  })
})
