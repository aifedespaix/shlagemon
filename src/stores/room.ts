import { defineStore } from 'pinia'

/** Les choix de la chambre. Les trophées, eux, viennent du carnet de succès. */
export const useRoomStore = defineStore('room', () => {
  const title = ref('nobody')
  const frame = ref('none')
  const wall = ref('damp')
  /** Objets posés (liste bornée par le catalogue). */
  const decors = ref<string[]>(['pizza'])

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
  }

  return {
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
