import type { Map as LeafletMap } from 'leaflet'
import type { ZoneId } from '~/type/zone'
import type { PathPoint } from '~/utils/mapPaths'
import type { TravelPart } from '~/utils/zoneTravel'
import { defineStore } from 'pinia'

/** A stop of a trip: a zone, or the island reached by sea (not a zone of the world). */
export type TripStop = ZoneId | 'village-f'

/** What the travel animation can do on the real map (registered by the map once mounted). */
export interface TravelMapApi {
  map: LeafletMap
  /** Centers the camera without animation. */
  center: (point: PathPoint) => void
  /** Fades the paths already drawn so the colored trace stands out. */
  dim: (on: boolean) => void
  /** Colors the first `walked` map units of the stretches, end to end. */
  trace: (parts: TravelPart[], walked: number) => void
  /** Walker on the path, or `null` to hide it. At sea it is a boat, `west` turns its bow left. */
  walker: (point: PathPoint | null, atSea?: boolean, west?: boolean) => void
  /** Highlights a zone: pulsing ring and its name, `null` to clear. */
  focus: (id: ZoneId | null, progress?: number) => void
  /** Marks a zone as the active one. */
  active: (id: ZoneId) => void
  /** Removes everything the trip added. */
  clear: () => void
}

/**
 * Full-screen trip between zones. Stepping with the arrows opens the real map
 * (combat paused), walks the colored trace to the next zone, then closes the
 * map. The zone itself changes at the click, but its life (encounter, shiny
 * sound, fight, capture) waits for the arrival: see `waitArrival`.
 */
export const useZoneTravelStore = defineStore('zoneTravel', () => {
  /** Zones of the trip, from the departure to the latest arrival. */
  const route = ref<TripStop[]>([])
  const active = ref(false)
  /** 0 (hidden) to 1 (shown): fade of the map. */
  const fade = ref(1)
  /** Asked by the player (tap, Escape): the director ends the trip at once. */
  const skipRequested = ref(false)
  /** The trip starts from the open map (a zone picked on it): no fade in, and the map closes at the end. */
  const fromMap = ref(false)
  /** Une traversée déjà connue : la mer passe plus vite qu'à la première. */
  const shortSea = ref(false)
  /** When the map last closed on a new zone (ms, `Date.now()`): the scene plays its short arrival. */
  const arrivalAt = ref(0)
  const api = shallowRef<TravelMapApi | null>(null)

  const fromId = computed(() => route.value[0] ?? null)
  const toId = computed(() => route.value[route.value.length - 1] ?? null)

  /** Une traversée vers ou depuis l'île : aucune zone ni aucun combat en jeu. */
  const crossing = computed(() => route.value.includes('village-f'))

  function registerMap(value: TravelMapApi | null) {
    api.value = value
  }

  /** Starts a trip, or lengthens the one in progress. */
  function step(from: TripStop, to: TripStop, options: { fromMap?: boolean, shortSea?: boolean } = {}) {
    if (!active.value) {
      route.value = [from, to]
      skipRequested.value = false
      fromMap.value = !!options.fromMap
      shortSea.value = !!options.shortSea
      fade.value = fromMap.value ? 1 : 0
      active.value = true
      return
    }
    route.value = [...route.value, to]
  }

  function markArrival() {
    arrivalAt.value = Date.now()
  }

  function skip() {
    if (active.value)
      skipRequested.value = true
  }

  /** Resolves once the trip is over (at once when there is none): the new zone can then come alive. */
  function waitArrival(): Promise<void> {
    if (!active.value)
      return Promise.resolve()
    return new Promise((resolve) => {
      const stop = watch(active, (on) => {
        if (on)
          return
        stop()
        resolve()
      })
    })
  }

  function reset() {
    active.value = false
    skipRequested.value = false
    route.value = []
    fromMap.value = false
    fade.value = 1
  }

  return {
    route,
    active,
    fade,
    skipRequested,
    fromMap,
    shortSea,
    arrivalAt,
    api,
    fromId,
    toId,
    crossing,
    registerMap,
    step,
    markArrival,
    skip,
    waitArrival,
    reset,
  }
})
