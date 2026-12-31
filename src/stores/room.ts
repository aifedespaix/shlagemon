import type { RoomSpot } from '~/data/roomSpots'
import { defineStore } from 'pinia'
import { clampSpot, roomItem } from '~/data/roomSpots'

/** Les choix de la chambre. Les trophées, eux, viennent du carnet de succès. */
export const useRoomStore = defineStore('room', () => {
  const title = ref('nobody')
  const frame = ref('none')
  const wall = ref('damp')
  /** Objets posés (liste bornée par le catalogue). */
  const decors = ref<string[]>(['pizza'])

  /** Meubles déplacés (une entrée par meuble au plus) ; les autres sont à leur place d'origine. */
  const spots = ref<Record<string, RoomSpot>>({})

  function spotOf(id: string): RoomSpot {
    return spots.value[id] ?? roomItem(id)?.home ?? { x: 0.5, y: 0.5 }
  }

  function move(id: string, spot: RoomSpot) {
    if (roomItem(id)) {
      spots.value = {
        ...spots.value,
        [id]: clampSpot(spot),
      }
    }
  }

  function tidy() {
    spots.value = {}
  }

  function toggleDecor(id: string) {
    decors.value = decors.value.includes(id)
      ? decors.value.filter(d => d !== id)
      : [...decors.value, id]
  }

  function reset() {
    title.value = 'nobody'
    frame.value = 'none'
    wall.value = 'damp'
    decors.value = ['pizza']
    tidy()
  }

  return {
    spots,
    spotOf,
    move,
    tidy,
    title,
    frame,
    wall,
    decors,
    toggleDecor,
    reset,
  }
}, {
  persist: true,
})
