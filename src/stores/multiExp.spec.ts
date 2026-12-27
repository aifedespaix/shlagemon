import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, reactive } from 'vue'
import { multiExpObjectives, multiExpSharePercent, useMultiExpStore } from './multiExp'

vi.mock('~/modules/i18n', () => ({
  i18n: {
    global: {
      t: (key: string) => key,
    },
  },
}))
const toastSuccess = vi.fn()
const toastWarning = vi.fn()
vi.mock('~/modules/toast', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    warning: (...args: unknown[]) => toastWarning(...args),
  },
}))

interface FakeMon { id: string, busy?: boolean, xpFrozenUntil?: number, exhaustedUntil?: number, base: { name: string }, lvl: number, rarity: number, isShiny: boolean, heldItemId: string | null }

const gainXp = vi.fn()
const dex = reactive({
  shlagemons: [] as FakeMon[],
  activeShlagemon: null as FakeMon | null,
  gainXp,
  effectiveXpGain: (_mon: unknown, amount: number) => amount,
})
vi.mock('~/stores/shlagedex', () => ({
  useShlagedexStore: () => dex,
}))

const badges = reactive<Record<string, boolean>>({})
vi.mock('~/stores/player', () => ({
  usePlayerStore: () => ({
    hasBadge: (id: string) => !!badges[id],
  }),
}))

const progress = reactive({ kingsDefeated: {} as Record<string, boolean> })
vi.mock('~/stores/zoneProgress', () => ({
  useZoneProgressStore: () => progress,
}))

const equipment = reactive({
  holders: {} as Record<string, string | null>,
  getHolder(id: string) { return this.holders[id] || null },
})
vi.mock('~/stores/equipment', () => ({
  useEquipmentStore: () => equipment,
}))

const inventory = reactive({
  items: {} as Record<string, number>,
  remove(id: string, qty = 1) {
    this.items[id] = (this.items[id] || 0) - qty
    if (this.items[id] <= 0)
      delete this.items[id]
  },
})
vi.mock('~/stores/inventory', () => ({
  useInventoryStore: () => inventory,
}))

function mon(id: string, extra: Partial<FakeMon> = {}): FakeMon {
  return {
    id,
    base: { name: `name.${id}` },
    lvl: 10,
    rarity: 10,
    isShiny: false,
    heldItemId: null,
    ...extra,
  }
}

function populate(count: number) {
  dex.shlagemons = Array.from({ length: count }, (_, i) => mon(`m${i}`))
}

describe('multiExpSharePercent', () => {
  it('gives half the XP to a single Shlagémon', () => {
    expect(multiExpSharePercent(1, 1)).toBe(50)
  })

  it('never lowers the share when a slot opens', () => {
    expect(multiExpSharePercent(2, 1)).toBe(50)
    expect(multiExpSharePercent(2, 2)).toBe(30)
    expect(multiExpSharePercent(11, 10)).toBe(15)
  })

  it('gives nothing without slots or receivers', () => {
    expect(multiExpSharePercent(0, 3)).toBe(0)
    expect(multiExpSharePercent(3, 0)).toBe(0)
  })
})

describe('multi exp store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    dex.shlagemons = []
    dex.activeShlagemon = null
    gainXp.mockClear()
    toastSuccess.mockClear()
    toastWarning.mockClear()
    Object.keys(badges).forEach(k => delete badges[k])
    progress.kingsDefeated = {}
    equipment.holders = {}
    inventory.items = {}
  })

  // The fake stores outlive each test: stop the watchers of the previous store.
  afterEach(() => useMultiExpStore().$dispose())

  it('stays locked until the second arena is won', () => {
    populate(3)
    const store = useMultiExpStore()
    expect(store.unlocked).toBe(false)
    expect(store.slots).toBe(0)
    expect(store.add('m0')).toBe(false)
    badges.arena40 = true
    expect(store.unlocked).toBe(true)
    expect(store.slots).toBe(1)
    expect(store.add('m0')).toBe(true)
  })

  it('opens one slot per completed objective', () => {
    badges.arena40 = true
    populate(60)
    progress.kingsDefeated = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`k${i}`, true]))
    const store = useMultiExpStore()
    expect(store.completedCount).toBe(2)
    expect(store.slots).toBe(3)
    expect(store.maxSlots).toBe(multiExpObjectives.length + 1)
  })

  it('refuses members beyond the slots', () => {
    badges.arena40 = true
    populate(3)
    const store = useMultiExpStore()
    expect(store.add('m0')).toBe(true)
    expect(store.add('m1')).toBe(false)
    expect(store.members.map(m => m.id)).toEqual(['m0'])
  })

  it('swaps a member for another when the list is full', () => {
    badges.arena40 = true
    populate(3)
    const store = useMultiExpStore()
    store.add('m0')
    expect(store.isFull).toBe(true)
    expect(store.replace('m0', 'm1')).toBe(true)
    expect(store.members.map(m => m.id)).toEqual(['m1'])
    expect(store.replace('m0', 'm2')).toBe(false)
    expect(store.replace('m1', 'm1')).toBe(false)
    expect(store.replace('m1', 'ghost')).toBe(false)
  })

  it('shares the pool with every member except the active one', async () => {
    badges.arena40 = true
    populate(60)
    const store = useMultiExpStore()
    store.add('m0')
    store.add('m1')
    dex.activeShlagemon = dex.shlagemons[1]
    await store.distribute(1000, 20)
    expect(gainXp).toHaveBeenCalledTimes(1)
    expect(gainXp).toHaveBeenCalledWith(dex.shlagemons[0], 500, undefined, undefined, 20)
  })

  it('ne donne rien aux épuisés ni à ceux qui ont plus de 30 niveaux de moins', async () => {
    badges.arena40 = true
    populate(60)
    const store = useMultiExpStore()
    store.add('m0')
    store.add('m1')
    store.add('m2')
    const [tired, weak, main] = dex.shlagemons as Array<FakeMon & { exhaustedUntil?: number }>
    tired.exhaustedUntil = Date.now() + 60_000
    weak.lvl = 10
    main.lvl = 50
    dex.activeShlagemon = main
    expect(store.status(tired)).toBe('exhausted')
    expect(store.status(weak)).toBe('tooLow')
    expect(store.status(main)).toBe('principal')
    await store.distribute(1000, 20)
    expect(gainXp).not.toHaveBeenCalled()
  })

  it('coupé : garde l\'équipe et laisse toute l\'XP au principal', async () => {
    badges.arena40 = true
    populate(125)
    const store = useMultiExpStore()
    store.add('m0')
    store.add('m1')
    store.setPaused(true)
    expect(store.members).toHaveLength(2)
    expect(store.receivers).toHaveLength(0)
    expect(store.keptXp(1000)).toBe(1000)
    await store.distribute(1000, 20)
    expect(gainXp).not.toHaveBeenCalled()
    store.setPaused(false)
    expect(store.receivers).toHaveLength(2)
  })

  it('retire d\'un coup les non éligibles et garde le principal et les autres', () => {
    badges.arena40 = true
    populate(125)
    const store = useMultiExpStore()
    store.add('m0')
    store.add('m1')
    store.add('m2')
    store.add('m3')
    const [tired, weak, main, ok] = dex.shlagemons as Array<FakeMon & { exhaustedUntil?: number }>
    tired.exhaustedUntil = Date.now() + 60_000
    weak.lvl = 10
    main.lvl = 50
    ok.lvl = 45
    dex.activeShlagemon = main
    expect(store.ineligible.map(i => [i.mon.id, i.reason])).toEqual([
      [tired.id, 'exhausted'],
      [weak.id, 'tooLow'],
    ])
    const gone = store.removeIneligible()
    expect(gone.map(m => m.id)).toEqual([tired.id, weak.id])
    expect(store.members.map(m => m.id)).toEqual([main.id, ok.id])
    expect(store.ineligible).toHaveLength(0)
  })

  it('accepte un trop faible (inactif) et chiffre les niveaux manquants', () => {
    badges.arena40 = true
    populate(3)
    const store = useMultiExpStore()
    const [weak, ok, main] = dex.shlagemons
    main.lvl = 80
    weak.lvl = 38
    ok.lvl = 50
    dex.activeShlagemon = main
    expect(store.levelsToEligible(weak)).toBe(12)
    expect(store.levelsToEligible(ok)).toBe(0)
    expect(store.add(weak.id)).toBe(true)
    expect(store.status(weak)).toBe('tooLow')
    expect(store.receivers).toEqual([])
    dex.activeShlagemon = ok
    expect(store.status(weak)).toBe('gains')
  })

  it('liste qui perd et qui retrouve l\'XP quand le principal change', () => {
    badges.arena40 = true
    populate(3)
    const store = useMultiExpStore()
    const [a, lowMain, highMain] = dex.shlagemons
    a.lvl = 40
    lowMain.lvl = 60
    highMain.lvl = 90
    dex.activeShlagemon = lowMain
    store.memberIds = [a.id]
    expect(store.principalImpact(highMain).loses.map(m => m.id)).toEqual([a.id])
    expect(store.principalImpact(highMain).gains).toEqual([])
    dex.activeShlagemon = highMain
    expect(store.principalImpact(lowMain).gains.map(m => m.id)).toEqual([a.id])
  })

  it('makes the active Shlagémon give up half of what goes to the list', async () => {
    populate(2)
    badges.arena40 = true
    const store = useMultiExpStore()
    store.add('m0')
    dex.activeShlagemon = dex.shlagemons[1]
    // 1 emplacement : 50 % partent vers la liste, le principal garde 75 %.
    expect(store.activeKeepRatio).toBe(0.75)
    expect(store.keptXp(1000)).toBe(750)
  })

  it('keeps all the XP when nobody receives', () => {
    populate(1)
    badges.arena40 = true
    const store = useMultiExpStore()
    dex.activeShlagemon = dex.shlagemons[0]
    expect(store.activeKeepRatio).toBe(1)
    expect(store.keptXp(1000)).toBe(1000)
  })

  it('moves a former Multi-EXP holder into the list and frees its held item', async () => {
    populate(3)
    dex.shlagemons[2].heldItemId = 'multi-exp'
    equipment.holders['multi-exp'] = 'm2'
    const store = useMultiExpStore()
    await nextTick()
    expect(store.unlocked).toBe(true)
    expect(store.members.map(m => m.id)).toEqual(['m2'])
    expect(dex.shlagemons[2].heldItemId).toBeNull()
    expect(equipment.holders['multi-exp']).toBeNull()
  })

  it('unlocks for a player who still had the item in the inventory', () => {
    inventory.items['multi-exp'] = 1
    const store = useMultiExpStore()
    expect(store.unlocked).toBe(true)
    expect(inventory.items['multi-exp']).toBeUndefined()
  })

  it('announces new slots after the first one', async () => {
    badges.arena40 = true
    populate(59)
    useMultiExpStore()
    await nextTick()
    expect(toastSuccess).not.toHaveBeenCalled()
    dex.shlagemons.push(mon('extra'))
    await nextTick()
    expect(toastSuccess).toHaveBeenCalledTimes(1)
  })

  describe('exhausted Shlagémons', () => {
    it('removes a member that becomes exhausted and notifies', async () => {
      badges.arena40 = true
      populate(3)
      const store = useMultiExpStore()
      store.add('m0')
      toastWarning.mockClear()
      dex.shlagemons[0].exhaustedUntil = Date.now() + 60_000
      await nextTick()
      expect(store.memberIds).toEqual([])
      expect(toastWarning).toHaveBeenCalledTimes(1)
    })

    it('refuses to add an exhausted one, accepts it once recovered', async () => {
      badges.arena40 = true
      populate(2)
      dex.shlagemons[0].exhaustedUntil = Date.now() + 60_000
      const store = useMultiExpStore()
      expect(store.add('m0')).toBe(false)
      dex.shlagemons[0].exhaustedUntil = Date.now() - 1
      expect(store.add('m0')).toBe(true)
      await nextTick()
      expect(store.memberIds).toEqual(['m0'])
    })

    it('cleans an exhausted member found in a loaded save', async () => {
      badges.arena40 = true
      populate(2)
      dex.shlagemons[0].exhaustedUntil = Date.now() + 60_000
      const store = useMultiExpStore()
      store.memberIds = ['m0']
      dex.shlagemons = [...dex.shlagemons]
      await nextTick()
      expect(store.memberIds).toEqual([])
    })
  })

  describe('busy Shlagémons', () => {
    it('refuses to add or swap in a busy Shlagémon', () => {
      badges.arena40 = true
      populate(3)
      dex.shlagemons[1].busy = true
      const store = useMultiExpStore()
      expect(store.add('m1')).toBe(false)
      expect(store.toggle('m1')).toBe(false)
      expect(store.add('m0')).toBe(true)
      expect(store.replace('m0', 'm1')).toBe(false)
      expect(store.members.map(m => m.id)).toEqual(['m0'])
    })

    it('removes a member that becomes busy and notifies', async () => {
      badges.arena40 = true
      populate(3)
      const store = useMultiExpStore()
      store.add('m0')
      dex.shlagemons[0].busy = true
      await nextTick()
      expect(store.memberIds).toEqual([])
      expect(store.isMember('m0')).toBe(false)
      expect(toastWarning).toHaveBeenCalledTimes(1)
      expect(toastWarning.mock.calls[0][1]).toMatchObject({ category: 'shlagemon' })
    })

    it('keeps the other members when one becomes busy', async () => {
      badges.arena40 = true
      populate(60)
      progress.kingsDefeated = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`k${i}`, true]))
      const store = useMultiExpStore()
      store.add('m0')
      store.add('m1')
      dex.shlagemons[1].busy = true
      await nextTick()
      expect(store.memberIds).toEqual(['m0'])
    })

    it('cleans a busy member found in a loaded save', async () => {
      badges.arena40 = true
      populate(2)
      dex.shlagemons[0].busy = true
      const store = useMultiExpStore()
      store.memberIds = ['m0']
      dex.shlagemons = [...dex.shlagemons]
      await nextTick()
      expect(store.memberIds).toEqual([])
    })

    it('lets the Shlagémon back in once it is free again', async () => {
      badges.arena40 = true
      populate(2)
      const store = useMultiExpStore()
      store.add('m0')
      dex.shlagemons[0].busy = true
      await nextTick()
      dex.shlagemons[0].busy = false
      expect(store.add('m0')).toBe(true)
    })
  })

  it('does not count a max level or frozen member as a receiver', async () => {
    const store = useMultiExpStore()
    badges.arena40 = true
    dex.shlagemons = [
      mon('main', { lvl: 90 }),
      mon('max', { lvl: 100 }),
      mon('frozen', { lvl: 80 }),
      mon('ok', { lvl: 80 }),
    ]
    dex.shlagemons[2].xpFrozenUntil = Date.now() + 60_000
    dex.activeShlagemon = dex.shlagemons[0]
    badges.arena60 = true
    progress.kingsDefeated = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`z${i}`, true]))
    for (const id of ['max', 'frozen', 'ok'])
      expect(store.add(id)).toBe(true)

    expect(store.status(dex.shlagemons[1] as never)).toBe('maxed')
    expect(store.status(dex.shlagemons[2] as never)).toBe('frozen')
    expect(store.receivers.map(m => m.id)).toEqual(['ok'])
    expect(store.ineligible.map(i => [i.mon.id, i.reason])).toEqual([
      ['max', 'maxed'],
    ])
  })
})
