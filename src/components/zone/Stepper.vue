<script setup lang="ts">
import { toast } from '~/modules/toast'
import { HAPTIC, vibrate } from '~/utils/haptics'

/**
 * Zone header shared by the fight and the village, always at the same place:
 * ‹ previous zone · current zone (opens the map) · next zone ›.
 * The arrows travel zone by zone, the map is kept for long trips.
 */
const props = defineProps<{
  /** Hides the map button (when the host already offers one). */
  compact?: boolean
  /** Village objectives done, shown in the button (second line + thin bar). */
  progress?: { done: number, total: number }
}>()
const { t } = useI18n()
const zone = useZoneStore()
const ui = useUIStore()
const layout = useLayoutStore()
const visit = useZoneVisitStore()
const info = useZoneInfoStore()
const { prev, next, busy, goPrev, goNext, village, enterVillage } = useZoneStepper()
const { objectives: villageGoals, doneCount: villageDone } = useVillageProgress(village)
/** Entering a village from its wild zone: a small button next to the zone button. */
const villageProgress = computed(() => villageGoals.value.length
  ? `${villageDone.value}/${villageGoals.value.length}`
  : '')
const villageLabel = computed(() => village.value
  ? t('components.zone.Stepper.enterVillage', {
      village: t(village.value.name),
    })
  : '')

function goVillage(): void {
  if (busy.value)
    return
  vibrate(HAPTIC.tick)
  enterVillage()
}

/** The arrows only show once a second zone is open. */
const travelling = computed(() => info.hasMultipleZones)
const newZones = computed(() => visit.newZoneCount)
const hasProgress = computed(() => zone.current.type !== 'sauvage' && !!props.progress && props.progress.total > 0)
const progressPercent = computed(() => hasProgress.value && props.progress
  ? Math.min(100, Math.round((props.progress.done / props.progress.total) * 100))
  : 0)
/** Second line, always present so the stepper keeps the same height in a fight and in a village. */
const levels = computed(() => zone.current.type === 'sauvage'
  ? `${zone.current.minLevel} - ${zone.current.maxLevel}`
  : hasProgress.value && props.progress
    ? `${t('components.zone.Stepper.village')} · ${props.progress.done}/${props.progress.total}`
    : t('components.zone.Stepper.village'))
const mapTip = computed(() => {
  const base = `${t('components.zone.Stepper.openMapShort')} (M)`
  return newZones.value > 0
    ? `${base} · ${t('components.zone.Stepper.newZones', newZones.value)}`
    : base
})
const mapAria = computed(() => t('components.zone.Stepper.mapAria', {
  zone: t(zone.current.name),
  sub: levels.value,
}))
const canMap = computed(() => ui.displayZonePanel && layout.canOpenMap)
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
      toast.info(t('components.zone.Stepper.noNext'), { category: 'system', level: 0, pop: true })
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
      <slot name="left" />
    </div>

    <!-- Desktop: one button for the map and the zone name: icon, name + detail, shortcut. -->
    <button
      v-if="showMapButton"
      v-tooltip="mapTip"
      type="button"
      class="zs-merged"
      :aria-label="mapAria"
      @click="openMap"
    >
      <span class="relative flex-none">
        <span class="i-carbon:map block text-base text-brand-ink" aria-hidden="true" />
        <span v-if="newZones > 0" class="zs-dot" aria-hidden="true" />
      </span>
      <span class="min-w-0 flex flex-1 flex-col items-center leading-tight">
        <span class="max-w-full truncate font-bold">{{ t(zone.current.name) }}</span>
        <span v-if="levels" class="text-[0.85em] font-semibold tabular-nums opacity-75">{{ levels }}</span>
      </span>
      <kbd class="zs-key" aria-hidden="true">M</kbd>
      <span v-if="hasProgress" class="zs-progress" role="progressbar" :aria-valuenow="progress?.done" aria-valuemin="0" :aria-valuemax="progress?.total" :aria-label="t('components.zone.Stepper.progress', { done: progress?.done, total: progress?.total })">
        <span class="block h-full bg-emerald-500" :style="{ width: `${progressPercent}%` }" />
      </span>
    </button>
    <component
      :is="canMap ? 'button' : 'div'"
      v-else
      v-tooltip="canMap ? t('components.zone.Stepper.openMap') : undefined"
      :type="canMap ? 'button' : undefined"
      class="zs-where min-w-0 flex items-center justify-center gap-1.5 rounded-lg px-1.5"
      :class="{ 'zs-link': canMap }"
      :aria-label="canMap ? `${t(zone.current.name)}. ${t('components.zone.Stepper.openMap')}` : undefined"
      @click="openMap"
    >
      <span v-if="canMap" class="relative flex-none">
        <span class="i-carbon:map block text-sm opacity-70" aria-hidden="true" />
        <span v-if="newZones > 0" v-tooltip="t('components.zone.Stepper.newZones', newZones)" class="zs-dot" :aria-label="t('components.zone.Stepper.newZones', newZones)" />
      </span>
      <span class="min-w-0 flex flex-col items-center leading-tight">
        <span class="max-w-full truncate font-bold">{{ t(zone.current.name) }}</span>
        <span v-if="levels" class="text-[0.85em] font-semibold tabular-nums opacity-75">{{ levels }}</span>
      </span>
    </component>

    <div class="zs-side zs-right">
      <button
        v-if="village"
        v-tooltip="villageLabel"
        type="button"
        class="zs-village"
        :class="{ 'zs-off': busy }"
        :aria-label="villageLabel"
        :aria-disabled="busy"
        @click="goVillage"
      >
        <span class="i-carbon:home block text-sm" aria-hidden="true" />
        <span>{{ t('components.zone.Stepper.village') }}</span>
        <span v-if="villageProgress" class="tabular-nums opacity-80">{{ villageProgress }}</span>
      </button>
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
.zs-village {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
  color: var(--color-brand-ink, inherit);
  background: color-mix(in srgb, currentColor 12%, transparent);
  transition: background-color 0.15s;
}
.zs-village:hover {
  background: color-mix(in srgb, currentColor 22%, transparent);
}
.zs-village.zs-off {
  opacity: 0.45;
  cursor: default;
}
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
.zs-merged {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  min-width: 0;
  max-width: 100%;
  height: 2rem;
  padding: 0 0.5rem 0 0.625rem;
  overflow: hidden;
  border-radius: 0.5rem;
  color: inherit;
  background: rgb(var(--brand-500) / 0.2);
  box-shadow: inset 0 0 0 1px rgb(var(--brand-500) / 0.38);
  transition: background-color 0.15s ease;
}
@media (hover: hover) {
  .zs-merged:hover {
    background: rgb(var(--brand-500) / 0.32);
  }
}
.zs-merged:focus-visible {
  outline: 2px solid rgb(var(--brand-500));
  outline-offset: 2px;
}
.zs-progress {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  background: rgb(var(--brand-500) / 0.25);
}
.zs-key {
  padding: 0 0.3rem;
  border-radius: 0.25rem;
  font-family: inherit;
  font-size: 0.6875rem;
  font-weight: 800;
  line-height: 1.1rem;
  color: rgb(var(--brand-ink));
  background: rgb(var(--brand-500) / 0.28);
}
.zs-dot {
  position: absolute;
  top: -0.2rem;
  right: -0.25rem;
  width: 0.45rem;
  height: 0.45rem;
  border-radius: 9999px;
  background: rgb(var(--brand-500));
  box-shadow: 0 0 0 2px var(--sc-glass, rgb(255 255 255 / 0.9));
}
@media (prefers-reduced-motion: reduce) {
  .zs-step,
  .zs-step:not(.zs-off):active {
    transition: none;
    transform: none;
  }
}
</style>
