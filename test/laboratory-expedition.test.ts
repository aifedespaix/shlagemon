import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { expeditionMissions, expeditionOffers, expeditionShlagpur, expeditionSlots, postMismatch } from '~/utils/laboratoryExpedition'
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

  it('compte les emplacements selon les légendaires', () => {
    expect(expeditionSlots(0)).toBe(2)
    expect(expeditionSlots(3)).toBe(5)
    expect(expeditionSlots(40)).toBe(8)
  })

  it('applique les conditions des postes et le bonus de type', async () => {
    const { allShlagemons } = await import('~/data/shlagemons')
    const { useShlagedexStore } = await import('~/stores/shlagedex')
    const mon = useShlagedexStore().createShlagemon(allShlagemons[0])
    const post = expeditionMissions.shiny.posts[0]
    expect(postMismatch(post, { ...mon, isShiny: false, lvl: 100 })).toBe('shiny')
    expect(postMismatch(post, { ...mon, isShiny: true, lvl: 10 })).toBe('level')
    expect(postMismatch(post, { ...mon, isShiny: true, lvl: 80 })).toBeNull()
    expect(expeditionShlagpur(expeditionMissions.recon, true)).toBe(90)
  }, 30_000)

  it('propose la mission fixe et 4 missions tournantes stables', () => {
    const at = Date.UTC(2026, 11, 14, 10)
    const offers = expeditionOffers(at)
    expect(offers).toContain('recon')
    expect(offers).toHaveLength(5)
    expect(expeditionOffers(at + 60_000)).toEqual(offers)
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
    expect(store.start('recon', [])).toBe(false)
    expect(store.start('recon', [mon.id])).toBe(true)
    expect(mon.busy).toBe(true)
    expect(store.start('recon', [mon.id])).toBe(false)
    const [exp] = store.expeditions
    expect(store.collect(exp.id)).toBeNull()
    store.accelerate(11 * 60_000)
    store.tick()
    const loot = store.collect(exp.id)
    expect(loot?.shlagpur).toBeGreaterThanOrEqual(60)
    expect(mon.busy).toBe(false)
    expect(useGameStore().shlagpur).toBe(loot!.shlagpur)
  }, 30_000)
})
