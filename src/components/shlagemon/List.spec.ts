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

const multiExpStore = reactive({
  members: [] as any[],
  unlocked: true,
  isMember: (id: string) => multiExpStore.members.some((m: any) => m.id === id),
})
vi.mock('~/stores/multiExp', () => ({
  useMultiExpStore: () => multiExpStore,
}))

const openSpy = vi.fn()
vi.mock('~/stores/multiExpModal', () => ({
  useMultiExpModalStore: () => ({ open: openSpy }),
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
function createMon() {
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
    heldItemId: null,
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

/** The header now holds other buttons (sorting…): target the Multi Exp one by its icon, not the cards (their fixed slots show it too). */
function findMultiExpButton(wrapper: ReturnType<typeof mount>) {
  const iconClass = String(multiExp.icon).split(' ')[0]
  return wrapper.findAll('button').find(b => b.attributes('role') !== 'option' && b.find(`span[class~="${iconClass}"]`).exists())
}

describe('shlagemon List Multi Exp button', () => {
  beforeEach(() => {
    shlagemons.value = []
    multiExpStore.members = []
    openSpy.mockClear()
  })

  function mountList(isMainShlagedex: boolean) {
    const mon = createMon()
    shlagemons.value.push(mon)
    return mount(List, {
      props: {
        mons: [mon],
        isMainShlagedex,
      },
      global: { stubs },
    })
  }

  it('shows a greyed button while the list is empty, so the feature stays discoverable', () => {
    const button = findMultiExpButton(mountList(true))
    expect(button).toBeDefined()
    expect(button!.classes()).toContain('saturate-0')
  })

  it('lights the button up once a Shlagémon shares the XP', () => {
    multiExpStore.members = [
      createMon(),
    ]
    const button = findMultiExpButton(mountList(true))
    expect(button!.classes()).not.toContain('saturate-0')
  })

  it('opens the Multi Exp modal on click', async () => {
    await findMultiExpButton(mountList(true))!.trigger('click')
    expect(openSpy).toHaveBeenCalled()
  })

  it('hides the button outside the main Shlagédex', () => {
    expect(findMultiExpButton(mountList(false))).toBeUndefined()
  })
})
