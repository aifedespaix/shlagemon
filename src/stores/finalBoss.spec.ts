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
    boss.useHeal()
    boss.advance()
    expect(boss.index).toBe(25)
    expect(boss.isKnockedOut(mon.id)).toBe(true)
    expect(boss.healsLeft).toBe(3)
    expect(mon.hpCurrent).toBe(dex.maxHp(mon))
  })

  it('goes back to the last checkpoint on defeat', () => {
    useShlagedexStore().shlagemons.push(createDexShlagemon(allShlagemons[0], false, 50))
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

  it('resumes an interrupted run without reviving or healing anyone', () => {
    const dex = useShlagedexStore()
    const fallen = createDexShlagemon(allShlagemons[0], false, 50)
    const hurt = createDexShlagemon(allShlagemons[1], false, 50)
    const fresh = createDexShlagemon(allShlagemons[2], false, 50)
    dex.shlagemons.push(fallen, hurt, fresh)
    const boss = useFinalBossStore()
    boss.begin()
    for (let i = 0; i < 30; i++)
      boss.advance()
    boss.rememberHp(fallen.id, 0)
    boss.rememberHp(hurt.id, 7)
    // Changement de zone : soin automatique, qui ne doit pas compter.
    boss.rememberHp(hurt.id, dex.maxHp(hurt))
    for (const mon of dex.shlagemons)
      mon.hpCurrent = dex.maxHp(mon)
    boss.begin()
    expect(boss.index).toBe(30)
    expect(boss.attempts).toBe(1)
    expect(boss.isKnockedOut(fallen.id)).toBe(true)
    expect(fallen.hpCurrent).toBe(0)
    expect(hurt.hpCurrent).toBe(7)
    expect(fresh.hpCurrent).toBe(dex.maxHp(fresh))
  })

  it('counts a potion drunk during the fight', () => {
    const dex = useShlagedexStore()
    const mon = createDexShlagemon(allShlagemons[0], false, 50)
    dex.shlagemons.push(mon)
    dex.setActiveShlagemon(mon)
    const boss = useFinalBossStore()
    boss.begin()
    boss.setFighting(true)
    mon.hpCurrent = 10
    boss.rememberHp(mon.id, 10)
    dex.healActive(5)
    boss.rememberHp(mon.id, mon.hpCurrent)
    expect(boss.hp[mon.id]).toBe(15)
  })

  it('refuses to send a knocked out Shlagémon back during the fight', () => {
    const dex = useShlagedexStore()
    const alive = createDexShlagemon(allShlagemons[0], false, 50)
    const fallen = createDexShlagemon(allShlagemons[1], false, 50)
    dex.shlagemons.push(alive, fallen)
    dex.setActiveShlagemon(alive)
    const boss = useFinalBossStore()
    boss.begin()
    boss.setFighting(true)
    boss.markKnockedOut(fallen.id)
    dex.setActiveShlagemon(fallen)
    expect(dex.activeShlagemon?.id).toBe(alive.id)
  })

  it('gives back the survivors of the checkpoint after a defeat', () => {
    const dex = useShlagedexStore()
    const early = createDexShlagemon(allShlagemons[0], false, 50)
    const late = createDexShlagemon(allShlagemons[1], false, 50)
    dex.shlagemons.push(early, late)
    const boss = useFinalBossStore()
    boss.begin()
    boss.markKnockedOut(early.id)
    for (let i = 0; i < 30; i++)
      boss.advance()
    boss.markKnockedOut(late.id)
    // Plus personne debout : la reprise vaut défaite.
    boss.begin()
    expect(boss.index).toBe(25)
    expect(boss.isKnockedOut(early.id)).toBe(true)
    expect(boss.isKnockedOut(late.id)).toBe(false)
    boss.markKnockedOut(late.id)
    boss.defeat()
    expect(boss.isKnockedOut(late.id)).toBe(false)
    expect(boss.isKnockedOut(early.id)).toBe(true)
  })

  it('revives everyone only when the run starts over', () => {
    const dex = useShlagedexStore()
    const mon = createDexShlagemon(allShlagemons[0], false, 50)
    dex.shlagemons.push(mon)
    const boss = useFinalBossStore()
    boss.begin()
    boss.markKnockedOut(mon.id)
    for (let i = 0; i < 30; i++)
      boss.advance()
    boss.restart()
    expect(boss.index).toBe(0)
    expect(boss.isKnockedOut(mon.id)).toBe(false)
  })

  it('ignores a heal that does not come from a potion', () => {
    const boss = useFinalBossStore()
    boss.begin()
    boss.rememberHp('mon', 10)
    expect(boss.rememberHp('mon', 100)).toBe(10)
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
