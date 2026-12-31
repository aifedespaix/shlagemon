import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { useRoomStore } from '../stores/room'
import { isRoomChoiceOpen, roomTitles } from './room'
import { roomItem } from './roomSpots'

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

describe('meubles de la chambre', () => {
  it('garde les meubles dans la pièce et relit une vieille sauvegarde', () => {
    setActivePinia(createPinia())
    const room = useRoomStore()
    expect(room.spotOf('bed')).toEqual(roomItem('bed')!.home)
    room.move('bed', { x: 4, y: -1, flip: true })
    expect(room.spotOf('bed')).toEqual({ x: 1, y: 0, flip: true })
    room.move('inconnu', { x: 0, y: 0 })
    expect(Object.keys(room.spots)).toEqual(['bed'])
    room.tidy()
    expect(room.spots).toEqual({})
  })
})
