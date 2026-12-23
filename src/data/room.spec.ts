import { describe, expect, it } from 'vitest'
import { isRoomChoiceOpen, roomTitles } from './room'

describe('chambre', () => {
  it('s\'ouvre au nombre de succès ou par un succès précis', () => {
    const resistant = roomTitles.find(t => t.id === 'resistant')!
    expect(isRoomChoiceOpen(roomTitles[0], [])).toBe(true)
    expect(isRoomChoiceOpen(resistant, [])).toBe(false)
    expect(isRoomChoiceOpen(resistant, [
      { id: 'boss-final' },
    ])).toBe(true)
  })
})
