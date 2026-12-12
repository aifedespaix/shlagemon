<script setup lang="ts">
import type { Position } from '~/type/zone'
import { TRAVEL_ASPECT, travelFrame } from '~/utils/zoneTravel'

/**
 * Short map card shown when the player steps from one zone to the next: it
 * frames the trip, traces the path from the departure to the arrival and then
 * fades. Purely visual: the zone has already changed, nothing waits for it and
 * a tap on the card closes it.
 */
const { t } = useI18n()
const travel = useZoneTravelStore()
const zoneStore = useZoneStore()
const dex = useShlagedexStore()
const { accessibleZones } = useZoneAccess(toRef(dex, 'highestLevel'))

const VIEW_W = 320
const route = computed(() => {
  const list = accessibleZones.value
  const a = list.findIndex(z => z.id === travel.fromId)
  const b = list.findIndex(z => z.id === travel.toId)
  if (a < 0 || b < 0)
    return []
  return a <= b
    ? list.slice(a, b + 1)
    : list.slice(b, a + 1).reverse()
})
const points = computed(() => route.value.map(z => z.position))
const frame = computed(() => travelFrame(points.value))
const unit = computed(() => frame.value.w / VIEW_W)
const viewBox = computed(() => {
  const f = frame.value
  return `${f.x} ${f.y} ${f.w} ${f.h}`
})
function xy(p: Position): string {
  return `${p.lng},${-p.lat}`
}
const line = computed(() => points.value.map(xy).join(' '))
/** Other open zones inside the frame, as quiet reference dots. */
const others = computed(() => {
  const f = frame.value
  const ids = new Set(route.value.map(z => z.id))
  return accessibleZones.value.filter(z =>
    !ids.has(z.id)
    && z.position.lng >= f.x && z.position.lng <= f.x + f.w
    && -z.position.lat >= f.y && -z.position.lat <= f.y + f.h,
  )
})
/** Intermediate stops of a chained trip. */
const stops = computed(() => route.value.slice(1, -1))
const from = computed(() => route.value[0])
const to = computed(() => route.value[route.value.length - 1])
const label = computed(() => from.value && to.value
  ? t('components.zone.TravelCard.label', {
      from: t(from.value.name),
      to: t(to.value.name),
    })
  : '')
// The label is read once, politely, by screen readers.
const visible = computed(() => travel.active && route.value.length > 1 && zoneStore.currentId === travel.toId)
</script>

<template>
  <Transition name="zt">
    <button
      v-if="visible && from && to"
      type="button"
      class="zt-card"
      :aria-label="t('components.zone.TravelCard.dismiss')"
      @click="travel.dismiss()"
    >
      <span class="zt-title" role="status">
        <span class="zt-from">{{ t(from.name) }}</span>
        <span class="i-carbon:arrow-right flex-none" aria-hidden="true" />
        <span class="zt-to">{{ t(to.name) }}</span>
        <span class="sr-only">{{ label }}</span>
      </span>
      <svg
        :key="travel.key"
        class="zt-map"
        :viewBox="viewBox"
        :style="{ aspectRatio: String(TRAVEL_ASPECT) }"
        aria-hidden="true"
      >
        <circle
          v-for="z in others"
          :key="z.id"
          class="zt-dot"
          :cx="z.position.lng"
          :cy="-z.position.lat"
          :r="2.2 * unit"
        />
        <polyline class="zt-base" :points="line" :stroke-width="2.5 * unit" />
        <polyline class="zt-trace" :points="line" pathLength="1" :stroke-width="3.5 * unit" />
        <circle
          v-for="z in stops"
          :key="z.id"
          class="zt-stop"
          :cx="z.position.lng"
          :cy="-z.position.lat"
          :r="3 * unit"
        />
        <circle class="zt-from-dot" :cx="from.position.lng" :cy="-from.position.lat" :r="4.5 * unit" />
        <circle class="zt-ring" :cx="to.position.lng" :cy="-to.position.lat" :r="5 * unit" :stroke-width="2 * unit" />
        <circle class="zt-to-dot" :cx="to.position.lng" :cy="-to.position.lat" :r="5 * unit" />
      </svg>
    </button>
  </Transition>
</template>

<style scoped>
.zt-card {
  position: fixed;
  z-index: 60;
  left: 50%;
  top: 18%;
  translate: -50% 0;
  width: min(19rem, calc(100vw - 2rem));
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  padding: 0.6rem;
  border-radius: 0.9rem;
  border: 1px solid rgb(var(--brand-500) / 0.35);
  background: rgb(255 255 255);
  color: rgb(var(--brand-950));
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
:global(.dark) .zt-card {
  background: rgb(24 24 32);
  color: rgb(var(--brand-50));
}
.zt-title {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-width: 0;
  font-size: 0.8rem;
  font-weight: 700;
  line-height: 1.1;
}
.zt-from {
  min-width: 0;
  opacity: 0.6;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.zt-to {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.zt-map {
  width: 100%;
  border-radius: 0.5rem;
  background: rgb(var(--brand-500) / 0.1);
}
.zt-dot {
  fill: rgb(var(--brand-500) / 0.35);
}
.zt-base {
  fill: none;
  stroke: rgb(var(--brand-500) / 0.25);
  stroke-linecap: round;
  stroke-linejoin: round;
}
.zt-trace {
  fill: none;
  stroke: rgb(var(--brand-solid));
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  animation: zt-draw 0.38s cubic-bezier(0.4, 0, 0.2, 1) 0.1s forwards;
}
.zt-from-dot {
  fill: rgb(var(--brand-500) / 0.55);
}
.zt-stop {
  fill: rgb(var(--brand-solid));
}
.zt-to-dot {
  fill: rgb(var(--brand-solid));
  transform-box: fill-box;
  transform-origin: center;
  transform: scale(0);
  animation: zt-pop 0.2s ease-out 0.42s forwards;
}
.zt-ring {
  fill: none;
  stroke: rgb(var(--brand-solid));
  transform-box: fill-box;
  transform-origin: center;
  opacity: 0;
  animation: zt-ring 0.3s ease-out 0.45s forwards;
}
.zt-enter-active {
  transition:
    opacity 0.12s ease,
    transform 0.12s ease;
}
.zt-leave-active {
  transition: opacity 0.15s ease;
}
.zt-enter-from {
  opacity: 0;
  transform: translateY(-6px);
}
.zt-leave-to {
  opacity: 0;
}
@keyframes zt-draw {
  to {
    stroke-dashoffset: 0;
  }
}
@keyframes zt-pop {
  to {
    transform: scale(1);
  }
}
@keyframes zt-ring {
  from {
    opacity: 0.8;
    transform: scale(1);
  }
  to {
    opacity: 0;
    transform: scale(2.2);
  }
}
</style>
