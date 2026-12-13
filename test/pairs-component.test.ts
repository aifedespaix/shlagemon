import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import Pairs from '../src/components/minigame/Pairs.vue'

describe('pairs component', () => {
  it('gagne quand toutes les paires sont trouvées', async () => {
    vi.useFakeTimers()
    const wrapper = mount(Pairs)
    await vi.advanceTimersByTimeAsync(0)
    const vm = wrapper.vm as any
    const ids = new Set<string>(vm.board.map((c: any) => c.monId))
    expect(ids.size).toBe(18)
    for (const id of ids) {
      const pair = vm.board.filter((c: any) => c.monId === id)
      vm.choose(pair[0])
      vm.choose(pair[1])
      await vi.advanceTimersByTimeAsync(400)
    }
    await vi.advanceTimersByTimeAsync(1500)
    expect(wrapper.emitted('win')).toHaveLength(1)
    vi.useRealTimers()
  })
  it('compte une tentative sur une paire ratée et la referme', async () => {
    vi.useFakeTimers()
    const wrapper = mount(Pairs)
    await vi.advanceTimersByTimeAsync(0)
    const vm = wrapper.vm as any
    const a = vm.board[0]
    const b = vm.board.find((c: any) => c.monId !== a.monId)
    vm.choose(a)
    vm.choose(b)
    expect(vm.attempts).toBe(1)
    await vi.advanceTimersByTimeAsync(900)
    expect(a.state).toBe('hidden')
    vi.useRealTimers()
  })
})
