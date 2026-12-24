import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import Outcome from '../src/components/workbench/Outcome.vue'
import { useCraftWork } from '../src/composables/useCraftWork'

describe('établi : ce qu\'on vient d\'obtenir', () => {
  it('dit l\'effet d\'un objet forgé ou d\'un anneau monté, pas d\'un raté', () => {
    setActivePinia(createPinia())
    const forged = mount(Outcome, {
      props: {
        outcome: { kind: 'forged', item: 'throw-grenade', qty: 5 },
        details: true,
      },
    })
    expect(forged.find('[data-test="effect"]').exists()).toBe(true)
    const ring = mount(Outcome, {
      props: {
        outcome: { kind: 'crafted', item: 'advanced-attack-ring' },
        details: true,
      },
    })
    expect(ring.find('[data-test="effect"]').text()).toMatch(/\+\d+ %/)
    const mush = mount(Outcome, {
      props: {
        outcome: { kind: 'mush' },
        details: true,
      },
    })
    expect(mush.find('[data-test="effect"]').exists()).toBe(false)
  })
})

describe('établi : le temps de fabriquer', () => {
  it('ne fait l\'action qu\'au bout de la barre, et une seule à la fois', () => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    const action = vi.fn()
    const work = useCraftWork(900)
    work.start(action)
    work.start(action)
    vi.advanceTimersByTime(600)
    expect(action).not.toHaveBeenCalled()
    expect(work.working.value).toBe(true)
    vi.advanceTimersByTime(300)
    expect(action).toHaveBeenCalledTimes(1)
    expect(work.working.value).toBe(false)
    vi.useRealTimers()
  })
})
