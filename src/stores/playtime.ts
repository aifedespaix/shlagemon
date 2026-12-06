import { defineStore } from 'pinia'

/**
 * Tracks total play time in seconds.
 *
 * The counter automatically increments every second while the app is running.
 */
export const usePlaytimeStore = defineStore('playtime', () => {
  const seconds = ref(0)

  // Increment playtime every second
  useIntervalFn(() => {
    seconds.value += 1
  }, 1_000)

  const minutes = computed(() => Math.floor(seconds.value / 60))

  function reset() {
    seconds.value = 0
  }

  return { seconds, minutes, reset }
}, {
  persist: {
    pick: ['seconds'],
    serializer: {
      serialize: JSON.stringify,
      // Anciennes sauvegardes : le temps de jeu était stocké en minutes.
      deserialize: (raw) => {
        const data = JSON.parse(raw) as { seconds?: number, minutes?: number }
        if (typeof data.seconds !== 'number' && typeof data.minutes === 'number')
          return { seconds: data.minutes * 60 }
        return data
      },
    },
  },
})
