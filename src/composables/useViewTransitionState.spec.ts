import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useViewTransitionState } from './useViewTransitionState'

describe('useViewTransitionState', () => {
  beforeEach(() => {
    document.documentElement.classList.add('reduce-motion-off')
  })

  afterEach(() => {
    document.documentElement.classList.remove('reduce-motion-off')
    delete (document as unknown as Record<string, unknown>).startViewTransition
    delete document.documentElement.dataset.layoutChange
  })

  it('exposes the kind of change on <html> while the transition runs, then clears it', async () => {
    let finish: () => void = () => {}
    const seen: (string | undefined)[] = []
    ;(document as unknown as Record<string, unknown>).startViewTransition = vi.fn((update: () => Promise<void>) => {
      const done = Promise.resolve(update()).then(() => {
        seen.push(document.documentElement.dataset.layoutChange)
      })
      return {
        finished: new Promise<void>((resolve) => { finish = () => done.then(resolve) }),
      }
    })

    const source = ref({ scene: 'village', tools: [] as string[] })
    const committed = useViewTransitionState(
      () => source.value,
      value => JSON.stringify(value),
      (from, to) => from.scene === to.scene
        ? 'resize'
        : 'switch',
    )

    source.value = {
      scene: 'village',
      tools: ['inventory'],
    }
    await vi.waitFor(() => expect(seen).toEqual(['resize']))
    expect(committed.value.tools).toEqual(['inventory'])
    finish()
    await new Promise(resolve => setTimeout(resolve))
    expect(document.documentElement.dataset.layoutChange).toBeUndefined()

    source.value = {
      scene: 'battle',
      tools: ['inventory'],
    }
    await vi.waitFor(() => expect(seen).toEqual(['resize', 'switch']))
  })
})
