<script setup lang="ts">
import { toast } from '~/modules/toast'
import { HAPTIC, vibrate } from '~/utils/haptics'

/**
 * Zone header shared by the fight and the village, always at the same place:
 * ‹ previous zone · current zone (opens the map) · next zone ›.
 * The arrows travel zone by zone, the map is kept for long trips.
 */
const props = defineProps<{ /** Hides the map button (when the host already offers one). */ compact?: boolean }>()
const { t } = useI18n()
const zone = useZoneStore()
const ui = useUIStore()
const layout = useLayoutStore()
const visit = useZoneVisitStore()
const info = useZoneInfoStore()
const { prev, next, busy, goPrev, goNext } = useZoneStepper()

/** The arrows only show once a second zone is open. */
const travelling = computed(() => info.hasMultipleZones)
/** Second line, always present so the stepper keeps the same height in a fight and in a village. */
const levels = computed(() => zone.current.type === 'sauvage'
  ? `${zone.current.minLevel} - ${zone.current.maxLevel}`
  : t('components.zone.Stepper.village'))
const canMap = computed(() => ui.displayZonePanel && layout.canOpenMap)
const newZones = computed(() => visit.newZoneCount)
/** Desktop only: mobile keeps its own bar button. */
const showMapButton = computed(() => canMap.value && !ui.isMobile && !props.compact)

const prevLabel = computed(() => prev.value
  ? t('components.zone.Stepper.prev', {
      zone: t(prev.value.name),
    })
  : t('components.zone.Stepper.noPrev'))
const nextLabel = computed(() => next.value
  ? t('components.zone.Stepper.next', {
      zone: t(next.value.name),
    })
  : t('components.zone.Stepper.noNext'))

function step(direction: 'prev' | 'next'): void {
  const target = direction === 'prev'
    ? prev.value
    : next.value
  if (!target) {
    if (direction === 'next')
      toast.info(t('components.zone.Stepper.noNext'))
    return
  }
  if (busy.value)
    return
  vibrate(HAPTIC.tick)
  if (direction === 'prev')
    goPrev()
  else
    goNext()
}

function openMap(): void {
  if (!canMap.value)
    return
  vibrate(HAPTIC.tick)
  layout.openMap()
}
</script>

<template>
  <div class="zone-stepper zs-bar min-w-0">
    <!-- Far left: back. Far right: forward. The name sits in the middle, the little icons balance on each side of it. -->
    <button
      v-if="travelling"
      v-tooltip="prevLabel"
      type="button"
      class="zs-step zs-prev"
      :class="{ 'zs-off': !prev || busy }"
      :aria-label="prevLabel"
      :aria-disabled="!prev || busy"
      @click="step('prev')"
    >
      <span class="i-carbon:chevron-left text-lg" aria-hidden="true" />
    </button>
    <span v-else class="zs-prev" aria-hidden="true" />

    <div class="zs-side zs-left">
      <!-- Desktop: an explicit, named way to the map, with its shortcut. -->
      <button
        v-if="showMapButton"
        v-tooltip="`${t('components.zone.Stepper.openMap')} (M)`"
        type="button"
        class="zs-map text-brand-ink"
        :aria-label="t('components.zone.Stepper.openMap')"
        @click="openMap"
      >
        <span class="relative flex-none">
          <span class="i-carbon:map block text-base" aria-hidden="true" />
          <span v-if="newZones > 0" v-tooltip="t('components.zone.Stepper.newZones', newZones)" class="zs-dot" :aria-label="t('components.zone.Stepper.newZones', newZones)" />
        </span>
        <span>{{ t('components.zone.Stepper.map') }}</span>
        <kbd class="zs-key" aria-hidden="true">M</kbd>
      </button>
      <slot name="left" />
    </div>

    <component
      :is="canMap ? 'button' : 'div'"
      v-tooltip="canMap ? t('components.zone.Stepper.openMap') : undefined"
      :type="canMap ? 'button' : undefined"
      class="zs-where min-w-0 flex items-center justify-center gap-1.5 rounded-lg px-1.5"
      :class="{ 'zs-link': canMap }"
      :aria-label="canMap ? `${t(zone.current.name)}. ${t('components.zone.Stepper.openMap')}` : undefined"
      @click="openMap"
    >
      <span v-if="canMap && !showMapButton" class="relative flex-none">
        <span class="i-carbon:map block text-sm opacity-70" aria-hidden="true" />
        <span v-if="newZones > 0" v-tooltip="t('components.zone.Stepper.newZones', newZones)" class="zs-dot" :aria-label="t('components.zone.Stepper.newZones', newZones)" />
      </span>
      <span class="min-w-0 flex flex-col items-center leading-tight">
        <span class="max-w-full truncate font-bold">{{ t(zone.current.name) }}</span>
        <span v-if="levels" class="text-[0.85em] font-semibold tabular-nums opacity-75">{{ levels }}</span>
      </span>
    </component>

    <div class="zs-side zs-right">
      <slot name="right" />
    </div>

    <button
      v-if="travelling"
      v-tooltip="nextLabel"
      type="button"
      class="zs-step zs-next"
      :class="{ 'zs-off': !next || busy }"
      :aria-label="nextLabel"
      :aria-disabled="!next || busy"
      @click="step('next')"
    >
      <span class="i-carbon:chevron-right text-lg" aria-hidden="true" />
    </button>
    <span v-else class="zs-next" aria-hidden="true" />
  </div>
</template>

<style scoped>
.zs-step {
  position: relative;
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: 9999px;
  color: inherit;
  background: rgb(var(--brand-500) / 0.12);
  -webkit-tap-highlight-color: transparent;
  transition:
    background-color 0.15s ease,
    opacity 0.2s ease,
    transform 0.12s ease;
}
/* 44 px touch target without a taller header. */
.zs-step::after {
  content: '';
  position: absolute;
  inset: -0.375rem;
}
@media (hover: hover) {
  .zs-step:not(.zs-off):hover {
    background: rgb(var(--brand-500) / 0.24);
  }
  .zs-where.zs-link:hover {
    background: rgb(var(--brand-500) / 0.1);
  }
}
.zs-step:not(.zs-off):active {
  transform: scale(0.9);
}
.zs-step.zs-off {
  opacity: 0.3;
  cursor: default;
}
.zs-step:focus-visible,
.zs-where.zs-link:focus-visible {
  outline: 2px solid rgb(var(--brand-500));
  outline-offset: 1px;
}
.zs-where {
  min-height: 2rem;
  color: inherit;
  transition: background-color 0.15s ease;
}
.zs-where.zs-link {
  cursor: pointer;
}
/* Arrows at the edges, name in the exact middle (both side columns share the leftover), icons balanced around it. */
.zs-bar {
  display: grid;
  grid-template-columns: 2rem minmax(0, 1fr) minmax(0, max-content) minmax(0, 1fr) 2rem;
  align-items: center;
  column-gap: 0.375rem;
  width: 100%;
}
.zs-prev,
.zs-next {
  width: 2rem;
  height: 2rem;
}
.zs-side {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 0.375rem;
}
.zs-left {
  justify-content: flex-end;
}
.zs-right {
  justify-content: flex-start;
}
.zs-map {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  height: 2rem;
  padding: 0 0.625rem;
  border-radius: 0.5rem;
  font-size: 0.8125rem;
  font-weight: 700;
  background: rgb(var(--brand-500) / 0.16);
  transition: background-color 0.15s ease;
}
@media (hover: hover) {
  .zs-map:hover {
    background: rgb(var(--brand-500) / 0.28);
  }
}
.zs-map:focus-visible {
  outline: 2px solid rgb(var(--brand-500));
  outline-offset: 1px;
}
.zs-key {
  padding: 0 0.3rem;
  border-radius: 0.25rem;
  font-family: inherit;
  font-size: 0.6875rem;
  line-height: 1.1rem;
  background: rgb(var(--brand-500) / 0.2);
}
.zs-dot {
  position: absolute;
  top: -0.2rem;
  right: -0.25rem;
  width: 0.45rem;
  height: 0.45rem;
  border-radius: 9999px;
  background: rgb(var(--brand-500));
  box-shadow: 0 0 0 2px rgb(255 255 255 / 0.9);
}
@media (prefers-reduced-motion: reduce) {
  .zs-step,
  .zs-step:not(.zs-off):active {
    transition: none;
    transform: none;
  }
}
</style>
