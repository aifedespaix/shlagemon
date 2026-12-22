import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { nextTick, reactive, ref } from 'vue'

import ListGeneric from './ListGeneric.vue'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}))

const filterStore = reactive({ search: '', sortBy: 'level', sortAsc: true })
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
  newCount: 0,
  markAllSeen: vi.fn(),
})
vi.mock('~/stores/shlagedex', () => ({
  useShlagedexStore: () => dexStore,
}))

const stubs = {
  LayoutScrollablePanel: { template: '<div><slot name="header"/><slot name="content"/></div>' },
  UiSortControls: { template: '<div data-test="sort-controls"></div>' },
  UiSelectOption: { template: '<div data-test="sort-select"></div>' },
  UiSearchInput: { template: '<input />' },
  UiInfo: { template: '<div><slot /></div>' },
  TransitionGroup: { template: '<div><slot /></div>' },
}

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
function createMon(id = 'm1') {
  return {
    id,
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
    heldItemId: undefined,
  }
}

describe('listGeneric', () => {
  it('uses store shlagemons and emits events', async () => {
    const mon = createMon()
    shlagemons.value = [mon]
    const wrapper = mount(ListGeneric, {
      global: { stubs },
    })

    const item = wrapper.find('[role="option"]')
    expect(item.exists()).toBe(true)

    await item.trigger('click')
    expect(wrapper.emitted('select')?.[0]).toEqual([mon])

    await item.trigger('contextmenu')
    expect(wrapper.emitted('activate')?.[0]).toEqual([mon])
  })

  it('shows the shared toolbar (search, sort, direction, view) when controls are external', () => {
    shlagemons.value = []
    const wrapper = mount(ListGeneric, {
      props: { externalControls: true },
      global: { stubs },
    })
    const row = wrapper.find('input[name="search"]').element.closest('div.flex.flex-col')!
    expect(row.querySelector('[aria-label="components.ui.ListToolbar.sortBy"]')).not.toBeNull()
    expect(row.querySelector('[aria-label="components.ui.SortControls.descending"], [aria-label="components.ui.SortControls.ascending"]')).not.toBeNull()
    expect(wrapper.text()).not.toContain('/')
  })

  it('keeps the sort controls and count by default', () => {
    shlagemons.value = []
    const wrapper = mount(ListGeneric, {
      global: { stubs },
    })
    expect(wrapper.find('[aria-label="components.shlagemon.ListGeneric.sortBy"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('0 / ')
  })

  it('sorts by availability: present first ascending, away first descending', async () => {
    const mon = (id: string, lvl: number, busy: boolean) => ({
      ...createMon(id),
      base: {
        ...createMon(id).base,
        id,
        name: id,
      },
      lvl,
      busy,
    })
    shlagemons.value = [
      mon('away', 50, true),
      mon('low', 1, false),
      mon('high', 9, false),
    ]
    filterStore.search = ''
    filterStore.sortBy = 'availability'
    filterStore.sortAsc = true
    const wrapper = mount(ListGeneric, {
      global: { stubs },
    })
    const names = () => wrapper.findAll('[role="option"]').map(o => ['away', 'low', 'high'].find(n => o.text().includes(n)))
    expect(names()).toEqual(['high', 'low', 'away'])
    filterStore.sortAsc = false
    await nextTick()
    expect(names()).toEqual(['away', 'high', 'low'])
    filterStore.sortBy = 'level'
    filterStore.sortAsc = true
  })

  it('filters by name ignoring accents after the typing pause', async () => {
    vi.useFakeTimers()
    const a = createMon('a')
    const b = createMon('b')
    a.base = { ...a.base, id: 'ba', name: 'Évoli' }
    b.base = { ...b.base, id: 'bb', name: 'Salamèche' }
    shlagemons.value = [a, b]
    filterStore.search = ''
    const wrapper = mount(ListGeneric, {
      global: { stubs },
    })
    expect(wrapper.findAll('[role="option"]')).toHaveLength(2)

    filterStore.search = 'evo'
    await nextTick()
    // Filtrage différé : la liste ne bouge pas pendant la frappe.
    expect(wrapper.findAll('[role="option"]')).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(200)
    expect(wrapper.findAll('[role="option"]')).toHaveLength(1)

    filterStore.search = 'zzz'
    await vi.advanceTimersByTimeAsync(200)
    expect(wrapper.findAll('[role="option"]')).toHaveLength(0)
    expect(wrapper.find('[role="status"]').exists()).toBe(true)

    // Effacer est immédiat.
    filterStore.search = ''
    await nextTick()
    expect(wrapper.findAll('[role="option"]')).toHaveLength(2)
    filterStore.search = ''
    vi.useRealTimers()
  })

  it('renders cards progressively, not all at once', () => {
    shlagemons.value = Array.from({ length: 200 }, (_, i) => createMon(`m${i}`))
    const wrapper = mount(ListGeneric, {
      global: { stubs },
    })
    expect(wrapper.findAll('[role="option"]').length).toBeLessThan(200)
  })
})
