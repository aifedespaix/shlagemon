<script setup lang="ts">
/** Chapelet de pétards au premier affichage de l'édition, et bandeau rouge et or. */
const reduced = useReducedMotion()
const { edition } = useFestival()
/** Dernière édition déjà fêtée : une seule valeur, pas d'historique. */
const seen = useLocalStorage('shlagemon-cny-firecrackers', '')
const popping = ref(false)

/** `[x %, y %, retard s]` de chaque pétard. */
const pops = [
  [18, 30, 0],
  [72, 22, 0.18],
  [44, 48, 0.34],
  [84, 58, 0.55],
  [12, 66, 0.7],
  [58, 18, 0.9],
  [32, 74, 1.1],
  [68, 70, 1.3],
]

const { start } = useTimeoutFn(() => (popping.value = false), 2400, { immediate: false })

onMounted(() => {
  const key = edition.value?.key
  if (!key || reduced.value || seen.value === key)
    return
  seen.value = key
  popping.value = true
  start()
})
</script>

<template>
  <div v-if="popping && !reduced" class="cny-pops" aria-hidden="true" data-test="cny-firecrackers">
    <span
      v-for="([x, y, delay], i) in pops"
      :key="i"
      class="cny-pop"
      :style="{ left: `${x}%`, top: `${y}%`, animationDelay: `${delay}s` }"
    />
  </div>
</template>

<style scoped>
.cny-pops {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: 40;
}
/* Un éclat plat : huit traits autour d'un centre. */
.cny-pop {
  position: absolute;
  width: 64px;
  height: 64px;
  margin: -32px;
  border-radius: 50%;
  background: repeating-conic-gradient(
    #ef4444 0 9deg,
    transparent 9deg 45deg,
    #f59e0b 45deg 54deg,
    transparent 54deg 90deg
  );
  mask: radial-gradient(circle, transparent 0 9px, #000 10px);
  opacity: 0;
  animation: cny-pop 0.7s ease-out both;
}
@keyframes cny-pop {
  0% {
    opacity: 1;
    transform: scale(0.2);
  }
  60% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: scale(1.4) rotate(20deg);
  }
}
</style>

<style>
[data-festival='nouvel-an-chinois'] {
  background: linear-gradient(180deg, rgb(214 48 49 / 0.22), rgb(214 48 49 / 0.04) 70%);
  box-shadow: inset 0 2px 0 rgb(245 158 11 / 0.9);
}
</style>
