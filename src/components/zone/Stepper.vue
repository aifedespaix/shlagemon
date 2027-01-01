<script setup lang="ts">
import { appeaux, SPACE_APPEAU } from '~/data/appeaux'
import { VF_ANCHOR } from '~/data/villageF'
import { laboratoryVillage } from '~/data/zones/villages/laboratory'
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
}>()
const { t } = useI18n()
const zone = useZoneStore()
const ui = useUIStore()
const layout = useLayoutStore()
const visit = useZoneVisitStore()
const info = useZoneInfoStore()
const lab = useLabObjective()
const appeau = useAppeauStore()
const appeauModal = useAppeauModalStore()
/** Le sifflet n'a d'effet qu'en zone sauvage : la pastille n'apparaît que là. */
const showAppeau = computed(() => appeau.tier > 0 && zone.current.type === 'sauvage')
const appeauText = computed(() => {
  if (appeau.active === null || !appeau.range)
    return ''
  if (appeau.active === SPACE_APPEAU)
    return String(appeau.grandLevel)
  const a = appeaux[appeau.active]
  return `${a.min}-${a.max}`
})
const appeauColor = computed(() => appeau.active === null
  ? undefined
  : appeau.active === SPACE_APPEAU
    ? '#1f2937'
    : appeaux[appeau.active].color)
const appeauLabel = computed(() => appeauText.value
  ? t('components.zone.Stepper.appeauOn', { levels: appeauText.value })
  : t('components.zone.Stepper.appeauOff'))
const dexMissing = useDexMissingModalStore()
const labLockedTip = computed(() => t('components.zone.Stepper.labLocked', {
  owned: lab.owned.value,
  total: lab.total,
}))
const { prev, next, busy, goPrev, goNext, villages, goVillage, leaveVillage } = useZoneStepper()
const mapOpen = computed(() => layout.mapOpen)
/**
 * Village buttons, icon only. From the wild zone: one square per open village
 * (citadel on the right, laboratory on the left, so the bar stays balanced).
 * Inside a village the current one stays lit to walk back out (desktop), and
 * its sibling jumps straight over. Dimmed while the map is open.
 */
interface VillageButton { id: string, icon: string, label: string, on: boolean, side: 'left' | 'right' }
const villageButtons = computed<VillageButton[]>(() => {
  const home = zone.zones.find(z => z.id === (zone.current as { attachedTo?: string }).attachedTo)
  return villages.value
    .filter(v => !(ui.isMobile && v.id === zone.current.id))
    .map((v) => {
      const on = v.id === zone.current.id
      const lab = !!v.requiresLaboratoryUnlock
      return {
        id: v.id as string,
        icon: lab ? 'i-carbon:chemistry' : 'i-carbon:home',
        label: on
          ? t('components.zone.Stepper.leaveVillage', {
              zone: home
                ? t(home.name)
                : '',
            })
          : t('components.zone.Stepper.enterVillage', {
              village: t(v.name),
            }),
        on,
        side: lab ? 'left' : 'right',
      }
    })
})
/** The laboratory still closed: its square is there, locked, to tell what it takes. */
const labLocked = computed(() => {
  const anchor = zone.current.type === 'village'
    ? zone.current.attachedTo
    : zone.current.id
  return lab.locked.value && anchor === laboratoryVillage.attachedTo
})

const anomaly = useAnomalyStore()
const villageF = useVillageFStore()
const mainPanel = useMainPanelStore()
/** Au Pâturage Crado, le bateau pour le Village F, comme la porte d'un village. */
const islandHere = computed(() => anomaly.active && villageF.found
  && zone.current.id === VF_ANCHOR && mainPanel.current !== 'villageF')
function sailOut(): void {
  if (busy.value || mapOpen.value)
    return
  vibrate(HAPTIC.tick)
  mainPanel.showVillageF()
}

const leftVillages = computed(() => villageButtons.value.filter(b => b.side === 'left'))
const rightVillages = computed(() => villageButtons.value.filter(b => b.side === 'right'))

function pickVillage(b: VillageButton): void {
  if (busy.value || mapOpen.value)
    return
  vibrate(HAPTIC.tick)
  if (b.on)
    leaveVillage()
  else
    goVillage(b.id)
}

/** The arrows only show once a second zone is open. */
const travelling = computed(() => info.hasMultipleZones)
const newZones = computed(() => visit.newZoneCount)
/** Second line, always present so the stepper keeps the same height in a fight and in a village. */
const levels = computed(() => zone.current.type === 'sauvage'
  ? `${zone.current.minLevel} - ${zone.current.maxLevel}`
  : t('components.zone.Stepper.village'))
const mapTip = computed(() => {
  if (mapOpen.value)
    return `${t('components.zone.Stepper.closeMap')} (${t('components.zone.Stepper.escape')})`
  const base = `${t('components.zone.Stepper.openMapShort')} (M)`
  return newZones.value > 0
    ? `${base} · ${t('components.zone.Stepper.newZones', newZones.value)}`
    : base
})
const mapAria = computed(() => mapOpen.value
  ? t('components.zone.Stepper.closeMap')
  : t('components.zone.Stepper.mapAria', {
      zone: t(zone.current.name),
      sub: levels.value,
    }))
const canMap = computed(() => ui.displayZonePanel && layout.canOpenMap)
/** Desktop only: mobile keeps its own bar button. */
const showMapButton = computed(() => (canMap.value || mapOpen.value) && !ui.isMobile && !props.compact)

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

/** Same button opens and closes the map: the bar never changes while it is open. */
function toggleMap(): void {
  if (!canMap.value && !mapOpen.value)
    return
  vibrate(HAPTIC.tick)
  layout.toggleMap()
}
</script>

<template>
  <div class="zone-stepper zs-bar min-w-0" :class="{ 'zs-small': ui.isMobile }">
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
      <button
        v-for="b in leftVillages"
        :key="b.id"
        v-tooltip="b.label"
        type="button"
        class="zs-village"
        :class="{ 'zs-on': b.on, 'zs-off': busy || mapOpen }"
        :aria-label="b.label"
        :aria-disabled="busy || mapOpen"
        @click="pickVillage(b)"
      >
        <span :class="b.icon" class="block text-base" aria-hidden="true" />
      </button>
      <button
        v-if="labLocked"
        v-tooltip="labLockedTip"
        type="button"
        class="zs-village zs-locked"
        :class="{ 'zs-off': mapOpen }"
        :aria-label="labLockedTip"
        data-test="lab-locked"
        @click="dexMissing.open()"
      >
        <span class="i-carbon:chemistry block text-base" aria-hidden="true" />
        <span class="zs-lock i-carbon:locked" aria-hidden="true" />
      </button>
      <slot name="left" />
    </div>

    <!-- Desktop: one button for the map and the zone name. While the map is open it stays in place, lit, with a cross. -->
    <button
      v-if="showMapButton"
      v-tooltip="mapTip"
      type="button"
      class="zs-merged"
      :class="{ 'zs-on': mapOpen }"
      :aria-label="mapAria"
      :aria-pressed="mapOpen"
      @click="toggleMap"
    >
      <span class="relative flex-none">
        <span :class="mapOpen ? 'i-carbon:close' : 'i-carbon:map'" class="zs-merged-icon block text-base" aria-hidden="true" />
        <span v-if="newZones > 0 && !mapOpen" class="zs-dot" aria-hidden="true" />
      </span>
      <span class="min-w-0 flex flex-1 flex-col items-center leading-tight">
        <span class="max-w-full truncate font-bold">{{ t(zone.current.name) }}</span>
        <span v-if="levels" class="text-[0.85em] font-semibold tabular-nums opacity-75">{{ levels }}</span>
      </span>
      <kbd class="zs-key" aria-hidden="true">{{ mapOpen ? t('components.zone.Stepper.escape') : 'M' }}</kbd>
    </button>
    <!-- Mobile: the map lives on the bottom bar, so the name is just a centered label. -->
    <div v-else class="zs-where min-w-0 flex items-center justify-center rounded-lg px-1.5">
      <span class="min-w-0 flex flex-col items-center leading-tight">
        <span class="max-w-full truncate font-bold">{{ t(zone.current.name) }}</span>
        <span v-if="levels" class="text-[0.85em] font-semibold tabular-nums opacity-75">{{ levels }}</span>
      </span>
    </div>

    <div class="zs-side zs-right">
      <button
        v-for="b in rightVillages"
        :key="b.id"
        v-tooltip="b.label"
        type="button"
        class="zs-village"
        :class="{ 'zs-on': b.on, 'zs-off': busy || mapOpen }"
        :aria-label="b.label"
        :aria-disabled="busy || mapOpen"
        @click="pickVillage(b)"
      >
        <span :class="b.icon" class="block text-base" aria-hidden="true" />
      </button>
      <button
        v-if="islandHere"
        v-tooltip="t('components.zone.Stepper.sail')"
        type="button"
        class="zs-village"
        :class="{ 'zs-off': busy || mapOpen }"
        :aria-label="t('components.zone.Stepper.sail')"
        :aria-disabled="busy || mapOpen"
        data-test="sail-island"
        @click="sailOut"
      >
        <span class="i-mdi:sail-boat block text-base" aria-hidden="true" />
      </button>
      <button
        v-if="showAppeau"
        v-tooltip="appeauLabel"
        type="button"
        class="zs-appeau"
        :class="{ 'zs-on': appeauText }"
        :style="appeauColor ? { background: appeauColor } : undefined"
        :aria-label="appeauLabel"
        data-test="appeau-chip"
        @click="appeauModal.open()"
      >
        <span v-if="!appeauText" class="i-game-icons:whistle block text-base" aria-hidden="true" />
        <span v-else class="tabular-nums">{{ appeauText }}</span>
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
  display: grid;
  place-items: center;
  flex: none;
  width: 2rem;
  height: 2rem;
  border-radius: 0.5rem;
  color: rgb(5 150 105);
  background: rgb(5 150 105 / 0.16);
  box-shadow: inset 0 0 0 1px rgb(5 150 105 / 0.4);
  transition:
    background-color 0.15s ease,
    opacity 0.15s ease,
    transform 0.12s ease;
  -webkit-tap-highlight-color: transparent;
}
.zs-village.zs-locked {
  position: relative;
  color: inherit;
  background: rgb(127 127 127 / 0.14);
  box-shadow: inset 0 0 0 1px rgb(127 127 127 / 0.45);
}
.zs-lock {
  position: absolute;
  right: -0.2rem;
  bottom: -0.2rem;
  width: 0.8rem;
  height: 0.8rem;
}
.zs-village:hover {
  background: rgb(5 150 105 / 0.28);
}
.zs-village:active {
  transform: scale(0.92);
}
.zs-village.zs-on {
  color: #fff;
  background: rgb(5 150 105);
  box-shadow: none;
}
.zs-village.zs-off {
  opacity: 0.35;
  cursor: default;
  pointer-events: none;
}
.zs-small .zs-village {
  width: 1.75rem;
  height: 1.75rem;
}
:global(.dark .zs-village) {
  color: rgb(52 211 153);
  background: rgb(52 211 153 / 0.16);
  box-shadow: inset 0 0 0 1px rgb(52 211 153 / 0.4);
}
:global(.dark .zs-village.zs-on) {
  color: rgb(6 78 59);
  background: rgb(52 211 153);
  box-shadow: none;
}
.zs-appeau {
  display: grid;
  place-items: center;
  flex: none;
  min-width: 2rem;
  height: 2rem;
  padding: 0 0.3rem;
  border-radius: 0.5rem;
  font-size: 0.75rem;
  font-weight: 800;
  color: inherit;
  background: rgb(127 127 127 / 0.16);
}
.zs-appeau.zs-on {
  color: #fff;
}
.zs-small .zs-appeau {
  min-width: 1.75rem;
  height: 1.75rem;
  font-size: 0.6875rem;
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
}
.zs-step:not(.zs-off):active {
  transform: scale(0.9);
}
.zs-step.zs-off {
  opacity: 0.3;
  cursor: default;
}
.zs-step:focus-visible {
  outline: 2px solid rgb(var(--brand-500));
  outline-offset: 1px;
}
.zs-where {
  min-height: 2rem;
  color: inherit;
  transition: background-color 0.15s ease;
}
/* Arrows at the edges, name in the exact middle (both side columns share the leftover), icons balanced around it. */
.zs-bar {
  display: grid;
  grid-template-columns: 2rem minmax(2rem, 1fr) minmax(0, max-content) minmax(2rem, 1fr) 2rem;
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
.zs-merged.zs-on {
  color: #fff;
  background: rgb(var(--brand-solid));
  box-shadow: none;
}
.zs-merged.zs-on .zs-merged-icon,
.zs-merged.zs-on .zs-key {
  color: #fff;
}
.zs-merged.zs-on .zs-key {
  background: rgb(255 255 255 / 0.25);
}
.zs-merged:focus-visible {
  outline: 2px solid rgb(var(--brand-500));
  outline-offset: 2px;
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
html.reduce-motion .zs-step,
html.reduce-motion .zs-step:not(.zs-off):active {
  transition: none;
  transform: none;
}
</style>
