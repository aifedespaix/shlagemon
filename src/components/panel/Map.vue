<script setup lang="ts">
import type LeafletMap from '~/components/leaflet/map.vue'
import type { ZoneId } from '~/type/zone'
import { storeToRefs } from 'pinia'
import { computed, onMounted, watch } from 'vue'
import { zonesData } from '~/data/zones'

/**
 * World map, for long trips. It replaces the scene while open and closes
 * itself once a zone is chosen: the player lands straight in that zone.
 */
const { t } = useI18n()
const zone = useZoneStore()
const layout = useLayoutStore()
const travel = useZoneTravelStore()
const accessibility = useAccessibilityStore()
const reducedMotion = useReducedMotion()
const { currentZoneId } = storeToRefs(zone)
const ui = useUIStore()
const mapRef = ref<InstanceType<typeof LeafletMap> | null>(null)

/** The zone clicked once, waiting for the « go » button (same on mouse and touch). */
const preview = ref<{ id: ZoneId, html: string, locked: boolean } | null>(null)

// « Back » (mobile gesture, Escape) closes the zone card first, then the map.
useBackLayer(() => {
  preview.value = null
}, () => !!preview.value)

function onSelect(id: ZoneId) {
  if (!layout.mapOpen)
    return
  preview.value = null
  const from = currentZoneId.value
  if (id !== from)
    zone.setZone(id)
  // Same trace as with the arrows, over the whole distance: the map stays open until the walk is over.
  const played = id !== from
    && zone.currentId !== from
    && accessibility.zoneTravelMode !== 'off'
    && !reducedMotion.value
  if (played) {
    travel.step(from, id, { fromMap: true })
    return
  }
  if (zone.currentId !== from && !reducedMotion.value)
    travel.markArrival()
  layout.closeMap()
}

/** During a trip the map starts from the zone left behind, not from the one already reached. */
const focusId = computed(() => (travel.active ? travel.fromId : null) ?? currentZoneId.value)

onMounted(() => {
  mapRef.value?.centerOn(focusId.value)
})

watch(() => travel.active, (active) => {
  if (active)
    preview.value = null
})

watch(currentZoneId, (id) => {
  if (!travel.active)
    mapRef.value?.centerOn(id)
})

const fromName = computed(() => {
  const z = zonesData.find(zn => zn.id === travel.fromId)
  return z
    ? t(z.name)
    : ''
})
const toName = computed(() => {
  const z = zonesData.find(zn => zn.id === travel.toId)
  return z
    ? t(z.name)
    : ''
})
const stops = computed(() => Math.max(0, travel.route.length - 1))

// Each opening shows the current zone in the middle, once the map has a size.
const root = ref<HTMLElement | null>(null)
let shown = false
useResizeObserver(root, ([entry]) => {
  const visible = entry.contentRect.width > 0 && entry.contentRect.height > 0
  if (visible && !shown && !travel.active)
    mapRef.value?.centerOn(currentZoneId.value)
  shown = visible
})
</script>

<template>
  <div class="min-h-0 w-full flex flex-1 flex-col">
    <!-- Desktop: the same zone bar as in the scene stays at the top (no panel title), its map button lit. -->
    <ZoneHeader v-if="!ui.isMobile" />
    <div
      ref="root"
      class="relative w-full flex-1 overflow-hidden"
      :style="travel.active ? { opacity: travel.fade } : undefined"
    >
      <LeafletMap ref="mapRef" @select="onSelect" @preview="preview = $event" />
      <!-- One click shows the zone; this button goes there (double click / right click / long press skip it). -->
      <div v-if="preview && !travel.active" class="zone-card" role="dialog" :aria-label="t('components.panel.Map.zoneInfo')">
        <div class="zone-card__info" v-html="preview.html" />
        <button
          v-if="!preview.locked"
          type="button"
          class="zone-card__go"
          @click="onSelect(preview.id)"
        >
          <span class="i-carbon:arrow-right" aria-hidden="true" />
          {{ t('components.panel.Map.go') }}
        </button>
        <span v-if="!preview.locked" class="zone-card__hint">{{ t('components.panel.Map.goHint') }}</span>
      </div>
      <template v-if="travel.active">
        <!-- A tap anywhere (or Escape) ends the trip at once. -->
        <button
          type="button"
          class="travel-skip"
          :aria-label="t('components.panel.Map.skipLabel')"
          @click="travel.skip()"
        />
        <div class="travel-chip" role="status">
          <span class="min-w-0 truncate opacity-60">{{ fromName }}</span>
          <span class="i-carbon:arrow-right flex-none" aria-hidden="true" />
          <span class="min-w-0 truncate">{{ toName }}</span>
          <span v-if="stops > 1" class="travel-count">{{ stops }}</span>
          <span class="sr-only">{{ t('components.panel.Map.travelling', { from: fromName, to: toName }) }}</span>
        </div>
        <span class="travel-note travel-paused">
          <span class="i-carbon:pause-filled" aria-hidden="true" />
          {{ t('components.panel.Map.paused') }}
        </span>
        <span class="travel-note travel-tap">{{ t('components.panel.Map.skip') }}</span>
      </template>
    </div>
  </div>
</template>

<style scoped>
.zone-card {
  position: absolute;
  z-index: 1000;
  left: 0.5rem;
  right: 0.5rem;
  bottom: 0.5rem;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 0.75rem;
  padding: 0.75rem;
  border-radius: 0.75rem;
  border: 1px solid rgb(128 128 150 / 0.3);
  background: rgb(255 255 255);
  color: rgb(var(--brand-950));
}
:global(.dark .zone-card) {
  background: rgb(24 24 32);
  color: rgb(var(--brand-50));
}
.zone-card__info {
  flex: 1;
  min-width: 0;
}
.zone-card__hint {
  flex-basis: 100%;
  font-size: 0.6875rem;
  opacity: 0.6;
}
.zone-card__go {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2.75rem;
  padding: 0 1rem;
  border: 0;
  border-radius: 0.625rem;
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
}
.travel-skip {
  position: absolute;
  inset: 0;
  z-index: 1100;
  cursor: pointer;
  background: transparent;
  -webkit-tap-highlight-color: transparent;
}
.travel-chip {
  position: absolute;
  z-index: 1101;
  top: 0.625rem;
  left: 50%;
  translate: -50% 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  max-width: calc(100% - 1.5rem);
  padding: 0.3rem 0.875rem;
  border-radius: 9999px;
  border: 1px solid rgb(var(--brand-500) / 0.35);
  background: rgb(255 255 255);
  color: rgb(var(--brand-950));
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.2;
  pointer-events: none;
}
:global(.dark .travel-chip) {
  background: rgb(24 24 32);
  color: rgb(var(--brand-50));
}
.travel-count {
  padding: 0 0.4rem;
  border-radius: 9999px;
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
  font-size: 0.6875rem;
}
.travel-note {
  position: absolute;
  z-index: 1101;
  bottom: 0.625rem;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.25rem 0.625rem;
  border-radius: 0.5rem;
  background: rgb(20 18 29 / 0.8);
  color: #fff;
  font-size: 0.6875rem;
  font-weight: 600;
  pointer-events: none;
}
.travel-paused {
  left: 0.625rem;
}
.travel-tap {
  right: 0.625rem;
}
</style>
