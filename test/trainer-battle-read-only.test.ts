import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import ShlagemonListGeneric from '../src/components/shlagemon/ListGeneric.vue'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useFeatureLockStore } from '../src/stores/featureLock'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { actionBlockedReason, openAction } from '../src/utils/notificationActions'

describe('shlagédex during a trainer fight', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('stays readable while changes are locked', () => {
    const lock = useFeatureLockStore()
    lock.lockShlagedexChanges()
    expect(lock.isShlagedexLocked).toBe(true)
    expect(lock.isShlagedexReadable).toBe(true)
    expect(actionBlockedReason(openAction('dex'))).toBeUndefined()
    expect(actionBlockedReason(openAction('multiExp'))).toBeDefined()
  })

  it('is closed again by a full lock, and reopened by unlocking', () => {
    const lock = useFeatureLockStore()
    lock.lockShlagedexChanges()
    lock.lockAll()
    expect(lock.isShlagedexReadable).toBe(false)
    lock.unlockAll()
    expect(lock.isShlagedexLocked).toBe(false)
    expect(lock.isShlagedexReadable).toBe(true)
  })
})

describe('shlagédex cards during a trainer fight', () => {
  it('open their sheet but never change the main Shlagémon', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    useShlagedexStore().createShlagemon(carapouffe)
    useFeatureLockStore().lockShlagedexChanges()
    const wrapper = mount(ShlagemonListGeneric, {
      props: { showCheckbox: true },
      global: {
        plugins: [pinia],
        directives: {
          tooltip: () => {},
        },
      },
    })
    await wrapper.vm.$nextTick()
    const card = wrapper.get('[role="option"]')
    expect(card.attributes('aria-disabled')).toBeUndefined()
    await card.trigger('click')
    await card.trigger('contextmenu')
    expect(wrapper.emitted('select')).toHaveLength(1)
    expect(wrapper.emitted('activate')).toBeUndefined()
    expect(wrapper.get('input[type="checkbox"]').attributes('disabled')).toBeDefined()
  })
})
