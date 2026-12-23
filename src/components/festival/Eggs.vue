<script lang="ts">
/** Œufs déjà trouvés : partagé entre les combats, la scène étant recréée souvent. */
const found = ref<Record<number, true>>({})
/** Délai avant qu'un œuf trouvé soit recaché. */
const HIDE_AGAIN_MS = 90_000
</script>

<script setup lang="ts">
/**
 * Œufs de Pâques planqués sur les bords de la scène. Les toucher les casse,
 * sans aucun effet sur la partie.
 */
const { t } = useI18n()
const { edition } = useFestival()
const reduced = useReducedMotion()
const shown = computed(() => edition.value?.festival.id === 'paques' && !reduced.value)

/** Ce qui sort de la coquille. */
const prizes = ['i-mdi:rabbit', 'i-mdi:sock', 'i-mdi:fish'] as const

function crack(i: number) {
  if (found.value[i])
    return
  found.value[i] = true
  setTimeout(() => delete found.value[i], HIDE_AGAIN_MS)
}
</script>

<template>
  <template v-if="shown">
    <button
      v-for="(prize, i) in prizes"
      :key="prize"
      type="button"
      class="egg-spot"
      :class="[`egg-${i}`, { 'egg-found': found[i] }]"
      :aria-label="t('components.festival.Eggs.egg')"
      :disabled="!!found[i]"
      data-test="paques-egg"
      @click.stop="crack(i)"
    >
      <span class="egg-shell" />
      <span v-if="found[i]" class="egg-prize" :class="prize" />
    </button>
  </template>
</template>

<style scoped>
/*
 * Le bouton reste dans la scène et rogne sa coquille : un œuf qui dépasserait
 * ferait défiler la scène entière dès qu'il prend le focus.
 */
.egg-spot {
  position: absolute;
  display: grid;
  place-items: end center;
  width: 30px;
  height: 48px;
  padding: 0 0 4px;
  border: 0;
  background: none;
  overflow: clip;
  z-index: 15;
  cursor: pointer;
}
.egg-spot > * {
  grid-area: 1 / 1;
}
/* À moitié dehors : ils sont « cachés ». */
.egg-0 {
  left: 0;
  top: 46%;
}
.egg-0 .egg-shell {
  translate: -13px 0;
  rotate: 24deg;
}
.egg-1 {
  right: 0;
  top: 58%;
}
.egg-1 .egg-shell {
  translate: 12px 0;
  rotate: -28deg;
}
.egg-2 {
  right: 24%;
  bottom: 0;
}
.egg-2 .egg-shell {
  translate: 0 11px;
  rotate: 8deg;
}
.egg-shell {
  width: 18px;
  height: 23px;
  border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
  background: linear-gradient(180deg, #f472b6 0 40%, #fff 40% 50%, #f472b6 50% 66%, #fff 66% 76%, #f472b6 76%);
}
.egg-1 .egg-shell {
  background: linear-gradient(180deg, #38bdf8 0 34%, #fde047 34% 62%, #38bdf8 62%);
}
.egg-2 .egg-shell {
  background:
    radial-gradient(circle, #fff 0 2px, transparent 2.5px) 0 0 / 9px 8px,
    #84cc16;
}
.egg-found {
  cursor: default;
}
.egg-found .egg-shell {
  animation: egg-break 0.3s ease-out forwards;
}
.egg-prize {
  width: 22px;
  height: 22px;
  color: #b45309;
  opacity: 0;
  animation: egg-prize 1.6s ease-out forwards;
}
:global(.dark .egg-prize) {
  color: #fcd34d;
}
@keyframes egg-break {
  50% {
    transform: scale(1.3, 0.7);
  }
  to {
    transform: scale(1.6, 0.2);
    opacity: 0;
  }
}
@keyframes egg-prize {
  20%,
  75% {
    transform: translateY(-14px);
    opacity: 1;
  }
  to {
    transform: translateY(-24px);
    opacity: 0;
  }
}
</style>
