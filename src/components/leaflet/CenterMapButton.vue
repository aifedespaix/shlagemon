<script setup lang="ts">
import type { Map as LeafletMap } from 'leaflet'
import type { Position } from '~/type'

const props = defineProps<{ map?: LeafletMap | null, getTarget: () => Position }>()

const visible = ref(false)

function isCentered(map: LeafletMap): boolean {
  const pos = props.getTarget()
  const center = map.getCenter()
  const threshold = 2
  return Math.abs(center.lat - pos.lat) < threshold && Math.abs(center.lng - pos.lng) < threshold
}

function update() {
  const map = props.map
  if (map)
    visible.value = !isCentered(map)
  else
    visible.value = false
}

watch(
  () => props.map,
  (map, _, onCleanup) => {
    if (!map) {
      visible.value = false
      return
    }
    update()
    map.on('moveend', update)
    onCleanup(() => {
      map.off('moveend', update)
    })
  },
  { immediate: true },
)

watchEffect(() => {
  props.getTarget()
  update()
})

function center() {
  const map = props.map
  if (!map)
    return
  const pos = props.getTarget()
  map.panTo([pos.lat, pos.lng])
}

const { t } = useI18n()
</script>

<template>
  <!-- Toujours présent (aucun décalage), grisé et inerte quand la carte est déjà centrée.
       Coin haut droit, hors des bandes latérales de 44 px. Zone tactile 44 px, visuel 36 px. -->
  <button
    v-tooltip="t('components.leaflet.CenterMapButton.center')"
    type="button"
    class="center-map-btn"
    :class="{ 'center-map-btn--idle': !visible }"
    :disabled="!visible"
    :aria-label="t('components.leaflet.CenterMapButton.center')"
    @click="center"
  >
    <span class="center-map-btn__disc">
      <span class="i-carbon-center-circle text-xl" aria-hidden="true" />
    </span>
  </button>
</template>

<style scoped>
.center-map-btn {
  position: absolute;
  z-index: 500;
  top: 0.25rem;
  right: 3rem; /* 44 px de bande latérale + 4 px */
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  padding: 0;
  background: none;
  border: 0;
  cursor: pointer;
  outline: none;
  -webkit-tap-highlight-color: transparent;
  transition: opacity 0.2s ease;
}
.center-map-btn__disc {
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border-radius: 9999px;
  color: #1f2937;
  background: rgb(255 255 255 / 0.92);
  box-shadow: 0 0 0 1px rgb(0 0 0 / 0.15);
  transition:
    background-color 0.15s ease,
    transform 0.15s ease;
}
:global(.dark .center-map-btn__disc) {
  color: #e5e7eb;
  background: rgb(31 41 55 / 0.92);
  box-shadow: 0 0 0 1px rgb(255 255 255 / 0.18);
}
.center-map-btn--idle {
  opacity: 0.4;
  cursor: default;
  pointer-events: none;
}
@media (hover: hover) {
  .center-map-btn:not(:disabled):hover .center-map-btn__disc {
    background: #fff;
  }
}
.center-map-btn:not(:disabled):active .center-map-btn__disc {
  transform: scale(0.92);
}
.center-map-btn:focus-visible .center-map-btn__disc {
  box-shadow: 0 0 0 2px rgb(var(--brand-solid));
}
</style>
