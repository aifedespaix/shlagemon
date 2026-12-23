<script setup lang="ts">
/** Lanternes plates suspendues en haut de la scène pendant le Nouvel An chinois. */
const { edition } = useFestival()
const reduced = useReducedMotion()
const shown = computed(() => edition.value?.festival.id === 'nouvel-an-chinois' && !reduced.value)
</script>

<template>
  <div v-if="shown" class="lanterns" aria-hidden="true" data-test="cny-lanterns">
    <span v-for="i in 8" :key="i" class="lantern" />
  </div>
</template>

<style scoped>
.lanterns {
  position: absolute;
  inset: 0 0 auto;
  display: flex;
  justify-content: space-between;
  padding: 0 6px;
  align-items: flex-start;
  height: 18px;
  border-top: 2px solid #92400e;
  z-index: 25;
  pointer-events: none;
}
.lantern {
  position: relative;
  width: 9px;
  height: 8px;
  margin-top: 1px;
  border-radius: 45%;
  background: #dc2626;
  transform-origin: 50% -1px;
  animation: lantern-sway 4s ease-in-out infinite alternate;
}
.lantern:nth-child(even) {
  margin-top: 3px;
  animation-delay: -2s;
}
/* Le fil, les deux embouts dorés et le pompon. */
.lantern::before {
  content: '';
  position: absolute;
  inset: -1px 2px;
  border-block: 1px solid #f59e0b;
}
.lantern::after {
  content: '';
  position: absolute;
  top: 9px;
  left: 4px;
  width: 1px;
  height: 3px;
  background: #f59e0b;
}
@keyframes lantern-sway {
  from {
    transform: rotate(-7deg);
  }
  to {
    transform: rotate(7deg);
  }
}
</style>
