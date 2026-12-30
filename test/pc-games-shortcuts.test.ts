import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { useUndoKeys } from '../src/composables/useUndoKeys'
import { generateSokoban, move, pathTo } from '../src/utils/sokoban'

describe('walking by tapping a cell (sokoban)', () => {
  const room = {
    width: 3,
    height: 3,
    walls: [
      false,
      false,
      false,
      false,
      true,
      false,
      false,
      false,
      false,
    ],
    goals: [],
  }

  it('goes round walls and never pushes a crate', () => {
    const state = {
      player: 0,
      crates: [1],
    }
    const path = pathTo(room, state, 2)!
    let current = state
    for (const dir of path)
      current = move(room, current, dir)!
    expect(current).toEqual({
      player: 2,
      crates: [1],
    })
  })

  it('refuses walls, crates and closed places', () => {
    expect(pathTo(room, { player: 0, crates: [] }, 4)).toBeNull()
    expect(pathTo(room, {
      player: 0,
      crates: [1],
    }, 1)).toBeNull()
    expect(pathTo(room, {
      player: 0,
      crates: [1, 3],
    }, 2)).toBeNull()
  })

  it('finds a path inside generated rooms', () => {
    const { room, start } = generateSokoban(2, 1234)
    expect(pathTo(room, start, start.player)).toEqual([])
  })
})

describe('undo keys', () => {
  it('answers U and Ctrl+Z, not Z alone nor in a text field', () => {
    const undo = vi.fn()
    const wrapper = mount(defineComponent({
      setup() {
        useUndoKeys(undo)
        return () => null
      },
    }))
    const press = (init: KeyboardEventInit, target: EventTarget = window) =>
      target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }))
    press({ key: 'u' })
    press({ key: 'z', ctrlKey: true })
    press({ key: 'z' })
    const input = document.createElement('input')
    document.body.append(input)
    press({ key: 'u' }, input)
    expect(undo).toHaveBeenCalledTimes(2)
    input.remove()
    wrapper.unmount()
  })
})
