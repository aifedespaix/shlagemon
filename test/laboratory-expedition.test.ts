import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { canSend, expeditionShlagpur, expeditionTiers } from '~/utils/laboratoryExpedition'
import { weeklyType, weekNumber } from '~/utils/laboratoryWeekly'

describe('laboratoire : type de la semaine', () => {
  it('change le lundi et reste stable dans la semaine', () => {
    const monday = new Date('2026-12-14T08:00:00Z')
    const sunday = new Date('2026-12-20T22:00:00Z')
    const nextMonday = new Date('2026-12-21T00:30:00Z')
    expect(weekNumber(monday)).toBe(weekNumber(sunday))
    expect(weekNumber(nextMonday)).toBe(weekNumber(monday) + 1)
    expect(weeklyType(monday)).toBe(weeklyType(sunday))
    expect(Object.keys(shlagemonTypes)).toContain(weeklyType(monday))
  })
})

describe('laboratoire : expéditions', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('respecte le niveau minimum et le bonus de type', () => {
    expect(canSend(expeditionTiers.long, 99)).toBe(false)
    expect(canSend(expeditionTiers.long, 100)).toBe(true)
    expect(expeditionShlagpur(expeditionTiers.short, true)).toBe(90)
  })

  it('envoie, raccourcit puis rend le butin', async () => {
    const { useShlagedexStore } = await import('~/stores/shlagedex')
    const { allShlagemons } = await import('~/data/shlagemons')
    const { useLaboratoryExpeditionStore } = await import('~/stores/laboratoryExpedition')
    const { useGameStore } = await import('~/stores/game')
    const dex = useShlagedexStore()
    const mon = dex.createShlagemon(allShlagemons[0])
    dex.setShlagemons([mon])
    const store = useLaboratoryExpeditionStore()
    expect(store.start('short', mon.id)).toBe(true)
    expect(mon.busy).toBe(true)
    expect(store.start('short', mon.id)).toBe(false)
    const [exp] = store.expeditions
    expect(store.collect(exp.id)).toBeNull()
    store.accelerate(11 * 60_000)
    store.tick()
    const loot = store.collect(exp.id)
    expect(loot?.shlagpur).toBeGreaterThanOrEqual(60)
    expect(mon.busy).toBe(false)
    expect(useGameStore().shlagpur).toBe(loot!.shlagpur)
  })
})
