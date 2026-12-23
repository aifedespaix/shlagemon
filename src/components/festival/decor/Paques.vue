<script setup lang="ts">
/** Le lapin en liberté conditionnelle traverse le bas de l'écran de temps en temps. Purement décoratif. */
const reduced = useReducedMotion()
</script>

<template>
  <div v-if="!reduced" class="easter-run" aria-hidden="true" data-test="paques-decor">
    <span class="easter-bunny">
      <span class="easter-hop i-mdi:rabbit" />
    </span>
  </div>
</template>

<style scoped>
.easter-run {
  position: fixed;
  inset: auto 0 2px;
  height: 40px;
  overflow: hidden;
  pointer-events: none;
  z-index: 40;
}
/* La course occupe le début du cycle, le reste du temps le lapin se cache. */
.easter-bunny {
  position: absolute;
  inset: auto 0 0;
  transform: translateX(-30px);
  animation: easter-cross 24s linear 3s infinite;
}
.easter-hop {
  display: block;
  width: 24px;
  height: 24px;
  color: #b45309;
  animation: easter-hop 0.45s ease-in-out infinite;
}
:global(.dark .easter-hop) {
  color: #fcd34d;
}
@keyframes easter-cross {
  30%,
  100% {
    transform: translateX(100%);
  }
}
@keyframes easter-hop {
  50% {
    transform: translateY(-12px) rotate(-8deg);
  }
}
</style>

<style>
[data-festival='paques'] {
  background: linear-gradient(180deg, rgb(243 156 18 / 0.22), rgb(243 156 18 / 0.04) 70%);
  box-shadow: inset 0 2px 0 rgb(243 156 18 / 0.7);
}
</style>
