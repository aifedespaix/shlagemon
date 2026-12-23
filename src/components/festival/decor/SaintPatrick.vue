<script setup lang="ts">
/** Liseré vert et quelques trèfles qui montent en titubant. Purement décoratif. */
const reduced = useReducedMotion()
</script>

<template>
  <div v-if="!reduced" class="patrick" aria-hidden="true" data-test="patrick-decor">
    <span v-for="i in 7" :key="i" class="patrick-clover i-mdi:clover" />
  </div>
</template>

<style scoped>
.patrick {
  position: fixed;
  inset: 0;
  overflow: hidden;
  border-top: 3px solid #16a34a;
  pointer-events: none;
  z-index: 200;
}
.patrick-clover {
  position: absolute;
  bottom: -24px;
  width: 16px;
  height: 16px;
  color: #16a34a;
  opacity: 0;
  animation: patrick-stagger 14s linear infinite;
}
.patrick-clover:nth-child(1) {
  left: 6%;
}
.patrick-clover:nth-child(2) {
  left: 21%;
  animation-delay: -8s;
}
.patrick-clover:nth-child(3) {
  left: 37%;
  width: 12px;
  height: 12px;
  animation-delay: -3s;
}
.patrick-clover:nth-child(4) {
  left: 52%;
  animation-delay: -11s;
}
.patrick-clover:nth-child(5) {
  left: 66%;
  width: 12px;
  height: 12px;
  animation-delay: -6s;
}
.patrick-clover:nth-child(6) {
  left: 79%;
  animation-delay: -1s;
}
.patrick-clover:nth-child(7) {
  left: 92%;
  width: 12px;
  height: 12px;
  animation-delay: -9s;
}
/* Ça monte de travers, comme à la sortie du bar. */
@keyframes patrick-stagger {
  0% {
    transform: translate(0, 0) rotate(0deg);
    opacity: 0;
  }
  10% {
    opacity: 0.5;
  }
  30% {
    transform: translate(18px, -30vh) rotate(35deg);
  }
  55% {
    transform: translate(-14px, -55vh) rotate(-30deg);
  }
  80% {
    transform: translate(16px, -80vh) rotate(25deg);
    opacity: 0.4;
  }
  100% {
    transform: translate(-6px, -102vh) rotate(-15deg);
    opacity: 0;
  }
}
</style>

<style>
[data-festival='saint-patrick'] {
  background: linear-gradient(180deg, rgb(34 197 94 / 0.22), rgb(34 197 94 / 0.04) 70%);
  box-shadow: inset 0 2px 0 rgb(34 197 94 / 0.7);
}
</style>
