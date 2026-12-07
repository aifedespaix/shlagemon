import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { reactive, ref } from 'vue'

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

  it('puts search and sort on one row when controls are external', () => {
    shlagemons.value = []
    const wrapper = mount(ListGeneric, {
      props: { externalControls: true },
      global: { stubs },
    })
    const row = wrapper.find('input[name="search"]').element.closest('div.flex.items-center')!
    expect(row.querySelector('[aria-label="components.shlagemon.ListGeneric.sortBy"]')).not.toBeNull()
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
})
