import type { TripStop } from '~/stores/zoneTravel'
import type { ZoneId } from '~/type/zone'
import type { PathPoint } from '~/utils/mapPaths'
import type { TravelPart } from '~/utils/zoneTravel'
import { VF_BEACH_LAT, VF_POSITION } from '~/data/villageF'
import { zonesData } from '~/data/zones'
import { crossing, easeInOut, MAP_TRIP_MAX_MS, pathLength, pointAt, stepDuration, travelParts, walkProgress } from '~/utils/zoneTravel'

type Phase = 'wait' | 'slide' | 'in' | 'focusFrom' | 'step' | 'focusTo' | 'out'

/** Longest wait for the real map to be on screen before the trip starts anyway. */
const MAP_WAIT_MS = 900

/** Under this on-screen distance (px) the camera jumps instead of gliding. */
const SLIDE_MIN_PX = 90
const SLIDE_MAX_MS = 420

/** Delay between two footsteps of the trip. */
const STEP_MS = 260
/** Delay between two strokes of the oars. */
const STROKE_MS = 620

/**
 * Plays the trip between zones on the real map: fade in, current zone
 * highlighted, colored trace walking to the next zone (the camera follows),
 * arrival zone highlighted, fade out. Steps taken meanwhile extend the trip.
 * Call once, from the root component.
 */
export function useZoneTravelDirector(): void {
  if (typeof window === 'undefined')
    return
  const travel = useZoneTravelStore()
  const layout = useLayoutStore()
  const zone = useZoneStore()
  const accessibility = useAccessibilityStore()
  const reducedMotion = useReducedMotion()
  const savages = zonesData.filter(z => z.type === 'sauvage' && z.position)
  const byId = (id: string) => zonesData.find(z => z.id === id)
  const toIsland = (z: (typeof savages)[number]) => Math.hypot(z.position.lat - VF_POSITION[0], z.position.lng - VF_POSITION[1])
  /** Le port : la zone sauvage la plus proche de l'île. */
  const coast = savages.reduce((best, z) => toIsland(z) < toIsland(best)
    ? z
    : best)

  const audio = useAudioStore()
  let token = 0
  let frame = 0

  function run() {
    const mine = ++token
    const fast = accessibility.zoneTravelMode === 'fast'
    const reduced = reducedMotion.value
    const scale = fast ? 0.5 : 1
    const fromMap = travel.fromMap
    // Started from the open map: nothing to introduce, the trace leaves at once.
    const focusMs = reduced || fromMap
      ? 0
      : fast ? 120 : 300
    const inMs = reduced
      ? 150
      : 250 * scale
    const outMs = reduced
      ? 200
      : (fromMap ? 200 : 380) * scale
    const openedHere = !layout.mapOpen
    if (openedHere && !layout.openMap()) {
      travel.reset()
      return
    }

    let phase: Phase = 'wait'
    /** Camera position when the slide to the departure zone starts. */
    let slideFrom: PathPoint | null = null
    let slideMs = 0
    let phaseAt = performance.now()
    /** Steps already walked. */
    let done = 0
    /** Parts of every step walked or being walked, in order. */
    const walkedParts: TravelPart[] = []
    let walkedBefore = 0
    let current: TravelPart[] = []
    let currentLen = 0
    let currentDur = 0
    let lastStepAt = 0
    let stepCount = 0
    let sailed = false
    /** Découpage d'une étape qui passe par la mer. */
    let sea: ReturnType<typeof crossing> | null = null

    /** Map markers only know the zones: nothing to light up for the island. */
    const zoneOnly = (id: TripStop): ZoneId | null => id === 'village-f'
      ? null
      : id

    const position = (id: TripStop): PathPoint | null => {
      if (id === 'village-f')
        return [...VF_POSITION]
      const z = byId(id)
      return z?.position
        ? [z.position.lat, z.position.lng]
        : null
    }

    function go(next: Phase, now: number) {
      phase = next
      phaseAt = now
    }

    function finish() {
      cancelAnimationFrame(frame)
      const api = travel.api
      api?.clear()
      api?.dim(false)
      if (travel.crossing) {
        audio.setVfAmbience(null)
        audio.playSynthSfx('vfDock')
      }
      if ((openedHere || fromMap) && layout.mapOpen)
        layout.closeMap()
      api?.active(zone.currentId)
      travel.reset()
      travel.markArrival()
    }

    /** Paths of one leg: over the roads between zones, straight across the sea for the island. */
    function legParts(a: TripStop, b: TripStop): TravelPart[] {
      if (a === 'village-f' || b === 'village-f') {
        // À pied jusqu'à la côte la plus proche de l'île, puis en bateau.
        const other = byId((a === 'village-f'
          ? b
          : a) as ZoneId)
        const port = position(coast.id)
        const island = position('village-f')
        if (!other || !port || !island)
          return []
        const crossing: TravelPart = {
          kind: 'sea',
          points: a === 'village-f'
            ? [island, port]
            : [port, island],
        }
        return a === 'village-f'
          ? [
              crossing,
              ...travelParts(coast, other, savages),
            ]
          : [
              ...travelParts(other, coast, savages),
              crossing,
            ]
      }
      const from = byId(a)
      const to = byId(b)
      return from && to
        ? travelParts(from, to, savages)
        : []
    }

    function beginStep(now: number) {
      current = legParts(travel.route[done], travel.route[done + 1])
      currentLen = current.reduce((sum, p) => sum + pathLength(p.points), 0)
      currentDur = stepDuration(current, scale, travel.route.length > 2, fromMap
        ? MAP_TRIP_MAX_MS
        : undefined)
      // La traversée se savoure : c'est la première, et il n'y en a pas d'autre.
      sea = current.some(part => part.kind === 'sea')
        ? crossing(current, scale)
        : null
      if (sea) {
        // Animations réduites : on est tout de suite arrivé.
        currentDur = reduced ? 0 : sea.ms
      }
      sailed = false
      walkedParts.push(...current)
      lastStepAt = now - STEP_MS

      travel.api?.focus(null)
      go('step', now)
    }

    function tick(now: number) {
      if (mine !== token)
        return
      frame = requestAnimationFrame(tick)
      const api = travel.api
      if (travel.skipRequested || (phase !== 'wait' && !layout.mapOpen)) {
        finish()
        return
      }
      const t = now - phaseAt
      const first = position(travel.route[0])
      const last = position(travel.route[travel.route.length - 1])

      switch (phase) {
        case 'wait': {
          if (api && layout.mapOpen && !fromMap)
            api.map.invalidateSize()
          const ready = !!api && layout.mapOpen && api.map.getSize().x > 0
          if (ready || t > MAP_WAIT_MS) {
            api?.dim(!reduced)
            api?.active(zoneOnly(travel.route[0]) ?? zone.currentId)
            const start = reduced ? last : first
            const here = api?.map.getCenter()
            if (fromMap && !reduced && api && start && here) {
              // The map was panned by hand: glide to the departure zone.
              slideFrom = [here.lat, here.lng]
              // Distance on screen: close enough (or already centred) means no glide at all.
              const a = api.map.latLngToContainerPoint(here)
              const b = api.map.latLngToContainerPoint([start[0], start[1]])
              const px = Math.hypot(a.x - b.x, a.y - b.y)
              if (px >= SLIDE_MIN_PX) {
                slideMs = Math.min(SLIDE_MAX_MS, 120 + px * 0.5) * scale
                go('slide', now)
                break
              }
            }
            if (start)
              api?.center(start)
            go('in', now)
          }
          break
        }
        case 'slide': {
          if (!slideFrom || !first || t >= slideMs) {
            if (first)
              api?.center(first)
            go('in', now)
            break
          }
          const f = easeInOut(t / slideMs)
          api?.center([
            slideFrom[0] + (first[0] - slideFrom[0]) * f,
            slideFrom[1] + (first[1] - slideFrom[1]) * f,
          ])
          break
        }
        case 'in':
          if (fromMap) {
            go('focusFrom', now)
            break
          }
          travel.fade = easeInOut(Math.min(1, t / inMs))
          if (t >= inMs) {
            travel.fade = 1
            go('focusFrom', now)
          }
          break
        case 'focusFrom':
          if (!reduced) {
            api?.focus(zoneOnly(travel.route[0]), focusMs
              ? Math.min(1, t / focusMs)
              : 1)
          }
          if (t >= focusMs) {
            if (reduced || done >= travel.route.length - 1)
              go('focusTo', now)
            else
              beginStep(now)
          }
          break
        case 'step': {
          // Constant pace; ramps only at the very start and end of the trip, not between chained steps.
          const leg = sea?.at(currentDur ? t : Infinity)
          const f = leg?.f ?? walkProgress(t / (currentDur || 1), done === 0
            ? 0.12
            : 0, done < travel.route.length - 2
            ? 0
            : 0.12)
          // La traversée part (ou arrive) à pied entre le port et la plage.
          const atSea = leg?.part.kind === 'sea' && pointAt(current.flatMap(part => part.points), f)[0] <= VF_BEACH_LAT
          // La corne une fois au départ du port, puis les rames.
          if (atSea && !sailed) {
            sailed = true
            lastStepAt = now
            audio.playSynthSfx(reduced ? 'boatStroke' : 'boatHorn')
            if (!reduced)
              audio.setVfAmbience('sea')
          }
          // Footsteps while the trace walks (not for the last stretch of the ease).
          const stepMs = (atSea ? STROKE_MS : STEP_MS) * (fast ? 0.7 : 1)
          if (!reduced && t < currentDur - stepMs * 0.5 && now - lastStepAt >= stepMs) {
            lastStepAt = now
            audio.playSynthSfx(atSea
              ? 'boatStroke'
              : stepCount++ % 2
                ? 'stepB'
                : 'stepA')
          }
          api?.trace(walkedParts, walkedBefore + currentLen * f)
          const pts = current.flatMap(p => p.points)
          if (pts.length) {
            const point = pointAt(pts, f)
            api?.center(point)
            const way = leg?.part.points
            api?.walker(point, atSea, atSea && !!way && way[way.length - 1][1] < way[0][1])
          }
          if (t >= currentDur) {
            walkedBefore += currentLen
            done++
            api?.walker(null)
            const arrived = zoneOnly(travel.route[done])
            if (done < travel.route.length - 1) {
              // Next step of a chain: no pause on the way.
              beginStep(now)
            }
            else {
              if (arrived)
                api?.active(arrived)
              go('focusTo', now)
            }
          }
          break
        }
        case 'focusTo':
          if (done < travel.route.length - 1) {
            beginStep(now)
            break
          }
          api?.active(zoneOnly(travel.route[travel.route.length - 1]) ?? zone.currentId)
          if (last)
            api?.center(last)
          api?.focus(zoneOnly(travel.route[travel.route.length - 1]), focusMs
            ? Math.min(1, t / focusMs)
            : 1)
          if (t >= focusMs + (reduced ? 120 : 0) + (fromMap ? 80 : 0))
            go('out', now)
          break
        case 'out':
          if (done < travel.route.length - 1) {
            travel.fade = 1
            beginStep(now)
            break
          }
          travel.fade = 1 - easeInOut(Math.min(1, t / outMs))
          if (t >= outMs)
            finish()
          break
      }
    }
    frame = requestAnimationFrame(tick)
  }

  watch(() => travel.active, (on) => {
    if (on)
      run()
    else
      token++
  })
}
