import type { ZoneId } from '~/type/zone'
import { defineStore } from 'pinia'

/** Total time the travel card stays on screen. */
export const TRAVEL_DURATION_MS = 800
/** A step taken within this delay extends the same trip. */
const CHAIN_WINDOW_MS = TRAVEL_DURATION_MS

/**
 * State of the short "trip" animation shown when the player steps from one
 * zone to the next with the arrows. It never blocks the game: the zone has
 * already changed when it starts, and the card only illustrates the move.
 */
export const useZoneTravelStore = defineStore('zoneTravel', () => {
  /** Zone the trip started from. */
  const fromId = ref<ZoneId | null>(null)
  /** Zone reached by the latest step. */
  const toId = ref<ZoneId | null>(null)
  /** Changes at every step: restarts the animation. */
  const key = ref(0)
  const active = ref(false)
  let startedAt = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  function dismiss() {
    active.value = false
    fromId.value = null
    toId.value = null
    if (timer)
      clearTimeout(timer)
    timer = undefined
  }

  /** Shows (or extends, when steps are chained quickly) a trip. */
  function start(from: ZoneId, to: ZoneId, duration = TRAVEL_DURATION_MS) {
    const now = Date.now()
    const chained = active.value && now - startedAt < CHAIN_WINDOW_MS
    if (!chained)
      fromId.value = from
    toId.value = to
    startedAt = now
    key.value++
    active.value = true
    if (timer)
      clearTimeout(timer)
    timer = setTimeout(dismiss, duration)
    // Going back to where the chain started cancels it.
    if (fromId.value === toId.value)
      dismiss()
  }

  return {
    fromId,
    toId,
    key,
    active,
    start,
    dismiss,
  }
})
