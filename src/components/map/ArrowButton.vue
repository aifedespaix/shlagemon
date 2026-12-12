<script setup lang="ts">
const props = defineProps<{ direction: 'prev' | 'next', disabled?: boolean }>()
const emit = defineEmits<{ (e: 'click'): void }>()

const isPrev = computed(() => props.direction === 'prev')
const { t } = useI18n()
const label = computed(() => t(`components.map.ArrowButton.${props.direction}`))
</script>

<template>
  <Transition name="arrow-fade">
    <!-- Bande latérale pleine hauteur : 44 px de zone tactile, fond discret qui s'estompe vers le centre. -->
    <button
      v-if="!disabled"
      v-tooltip="label"
      type="button"
      :aria-label="label"
      class="map-arrow absolute inset-y-0 z-501 w-11 flex items-center text-white/80 outline-none"
      :class="isPrev ? 'left-0 justify-start pl-1 map-arrow--prev' : 'right-0 justify-end pr-1 map-arrow--next'"
      @click="emit('click')"
    >
      <span
        class="map-arrow__icon text-2xl"
        :class="isPrev ? 'i-carbon:chevron-left' : 'i-carbon:chevron-right'"
        aria-hidden="true"
      />
    </button>
  </Transition>
</template>

<style scoped>
.map-arrow {
  --edge: 0.22;
  background: linear-gradient(var(--dir, to right), rgb(0 0 0 / var(--edge)), transparent);
  -webkit-tap-highlight-color: transparent;
  transition:
    opacity 0.25s ease,
    background-color 0.15s ease;
}
.map-arrow--prev {
  --dir: to right;
}
.map-arrow--next {
  --dir: to left;
}
.map-arrow__icon {
  opacity: 0.7;
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}
@media (hover: hover) {
  .map-arrow:hover {
    --edge: 0.38;
  }
  .map-arrow:hover .map-arrow__icon {
    opacity: 1;
  }
}
.map-arrow:active {
  --edge: 0.55;
}
.map-arrow:active .map-arrow__icon {
  opacity: 1;
  transform: scale(0.9);
}
.map-arrow:focus-visible {
  --edge: 0.45;
  box-shadow: inset 0 0 0 2px rgb(255 255 255 / 0.85);
}
.map-arrow:focus-visible .map-arrow__icon {
  opacity: 1;
}
.arrow-fade-enter-active,
.arrow-fade-leave-active {
  transition: opacity 0.25s ease;
}
.arrow-fade-enter-from,
.arrow-fade-leave-to {
  opacity: 0;
}
</style>
