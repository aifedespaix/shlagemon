import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive, ref } from 'vue'

import { multiExp } from '~/data/items'
import List from './List.vue'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}))

const filterStore = reactive({ search: '', sortBy: 'level', sortAsc: false })
vi.mock('~/stores/dexFilter', () => ({
  useDexFilterStore: () => filterStore,
}))

const featureLockStore = { isShlagedexLocked: false }
vi.mock('~/stores/featureLock', () => ({
  useFeatureLockStore: () => featureLockStore,
}))

const laboratoryStore = { isLegendaryBattleActive: false }
vi.mock('~/stores/laboratory', () => ({
  useLaboratoryStore: () => laboratoryStore,
}))

const shlagemons = ref<any[]>([])
const dexStore = reactive({
  shlagemons,
  activeShlagemon: null,
  newCount: 0,
  setActiveShlagemon: vi.fn(),
  markAllSeen: vi.fn(),
})
vi.mock('~/stores/shlagedex', () => ({
  useShlagedexStore: () => dexStore,
}))

const holders = ref<Record<string, string | null>>({})
const equipmentStore = reactive({
  holders,
  getHolder: (id: string) => holders.value[id] || null,
})
vi.mock('~/stores/equipment', () => ({
  useEquipmentStore: () => equipmentStore,
}))

const inventoryStore = reactive({ items: {} as Record<string, number> })
vi.mock('~/stores/inventory', () => ({
  useInventoryStore: () => inventoryStore,
}))

const wearableOpenSpy = vi.fn()
vi.mock('~/stores/wearableItem', () => ({
  useWearableItemStore: () => ({ open: wearableOpenSpy }),
}))

const openSpy = vi.fn()
vi.mock('~/stores/dexDetailModal', () => ({
  useDexDetailModalStore: () => ({ open: openSpy }),
}))

const type = {
  id: 'normal',
  name: 't',
  description: 'd',
  color: '#000',
  resistance: [],
  weakness: [],
  tags: [],
  passiveEffects: [],
}
function createMon(heldItemId?: string) {
  return {
    id: 'm1',
    base: {
      id: 'b1',
      name: 'test',
      description: 'd',
      types: [type],
      speciality: 'unique',
    },
    baseStats: {
      hp: 1,
      attack: 1,
      defense: 1,
      smelling: 1,
    },
    captureDate: '2024-01-01',
    captureCount: 1,
    lvl: 1,
    xp: 0,
    rarity: 1,
    sex: 'male',
    isShiny: false,
    hpCurrent: 1,
    allowEvolution: false,
    hp: 1,
    attack: 1,
    defense: 1,
    smelling: 1,
    heldItemId,
  }
}

const stubs = {
  LayoutScrollablePanel: { template: '<div><slot name="header"></slot><slot name="content"></slot></div>' },
  UiSortControls: { template: '<div></div>' },
  UiSearchInput: { template: '<input />' },
  UiButton: { template: '<button v-bind="$attrs"><slot /></button>' },
  UiInfo: { template: '<div><slot /></div>' },
  ShlagemonListItem: { template: '<div></div>' },
  TransitionGroup: { template: '<div><slot /></div>' },
}

/** The header now holds other buttons (sorting…): target the Multi Exp one by its icon. */
function findMultiExpButton(wrapper: ReturnType<typeof mount>) {
  const iconClass = String(multiExp.icon).split(' ')[0]
  return wrapper.findAll('button').find(b => b.find(`span[class~="${iconClass}"]`).exists())
}

describe('shlagemon List Multi Exp button', () => {
  beforeEach(() => {
    shlagemons.value = []
    holders.value = {}
    openSpy.mockClear()
    wearableOpenSpy.mockClear()
    inventoryStore.items = {}
  })

  it('renders the multi exp button when equipped even if not in inventory', () => {
    const mon = createMon(multiExp.id)
    shlagemons.value.push(mon)
    holders.value[multiExp.id] = mon.id
    const wrapper = mount(List, {
      props: {
        mons: [mon],
        isMainShlagedex: true,
      },
      global: { stubs },
    })
    const button = findMultiExpButton(wrapper)
    expect(button).toBeDefined()
    expect(button!.classes()).not.toContain('saturate-0')
  })

  it('opens the holder modal on click', async () => {
    const mon = createMon(multiExp.id)
    shlagemons.value.push(mon)
    holders.value[multiExp.id] = mon.id
    const wrapper = mount(List, {
      props: {
        mons: [mon],
        isMainShlagedex: true,
      },
      global: { stubs },
    })
    await findMultiExpButton(wrapper)!.trigger('click')
    expect(openSpy).toHaveBeenCalledWith(mon)
  })

  it('renders the multi exp button when owned but not equipped', () => {
    const mon = createMon()
    shlagemons.value.push(mon)
    inventoryStore.items[multiExp.id] = 1
    const wrapper = mount(List, {
      props: {
        mons: [mon],
        isMainShlagedex: true,
      },
      global: { stubs },
    })
    const button = findMultiExpButton(wrapper)
    expect(button).toBeDefined()
    expect(button!.classes()).toContain('saturate-0')
  })

  it('opens the equip modal when not equipped', async () => {
    const mon = createMon()
    shlagemons.value.push(mon)
    inventoryStore.items[multiExp.id] = 1
    const wrapper = mount(List, {
      props: {
        mons: [mon],
        isMainShlagedex: true,
      },
      global: { stubs },
    })
    await findMultiExpButton(wrapper)!.trigger('click')
    expect(wearableOpenSpy).toHaveBeenCalledWith(multiExp)
  })

  it('hides the multi exp button when item not owned', () => {
    const mon = createMon()
    shlagemons.value.push(mon)
    const wrapper = mount(List, {
      props: {
        mons: [mon],
        isMainShlagedex: true,
      },
      global: { stubs },
    })
    expect(findMultiExpButton(wrapper)).toBeUndefined()
  })
})
