<script setup lang="ts">
/** Taches de vin en aplat dans les marges et bouchons qui sautent. Purement décoratif. */
const reduced = useReducedMotion()
</script>

<template>
  <div v-if="!reduced" class="beaujolais" aria-hidden="true" data-test="beaujolais-decor">
    <!-- Éclaboussures. -->
    <svg v-for="i in 3" :key="`splash-${i}`" class="beaujolais-stain beaujolais-splash" viewBox="0 0 100 100">
      <path d="M48 17c10-2 12 9 20 12s17 1 17 12-11 11-10 21 8 17-2 21-13-7-23-5-16 14-25 8 1-16-5-24S3 53 9 44s15-1 21-7 6-18 18-20Z" />
      <circle cx="86" cy="18" r="6" />
      <circle cx="94" cy="31" r="2.5" />
      <circle cx="12" cy="80" r="4" />
      <circle cx="70" cy="93" r="3" />
      <circle cx="18" cy="22" r="2" />
    </svg>
    <!-- Ronds de verre laissés sur le comptoir. -->
    <svg v-for="i in 2" :key="`ring-${i}`" class="beaujolais-stain beaujolais-ring" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="42" stroke-width="7" stroke-dasharray="190 14 36 24" />
      <circle cx="56" cy="47" r="40" stroke-width="2.5" stroke-dasharray="80 60 50 70" />
    </svg>
    <span v-for="i in 4" :key="`cork-${i}`" class="beaujolais-cork" />
  </div>
</template>

<style scoped>
.beaujolais {
  --wine: #8e1538;
  --stain-opacity: 0.16;
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: 200;
}
:global(.dark .beaujolais) {
  --wine: #e0436b;
  --stain-opacity: 0.2;
}
.beaujolais-stain {
  position: absolute;
  opacity: var(--stain-opacity);
}
.beaujolais-splash {
  fill: var(--wine);
}
.beaujolais-ring {
  fill: none;
  stroke: var(--wine);
}
/* À cheval sur les bords : visible sans gêner la lecture. */
.beaujolais-stain:nth-of-type(1) {
  width: 104px;
  top: 17%;
  left: -40px;
}
.beaujolais-stain:nth-of-type(2) {
  width: 132px;
  right: -52px;
  bottom: 22%;
  rotate: 140deg;
}
.beaujolais-stain:nth-of-type(3) {
  width: 64px;
  top: -20px;
  right: 24%;
  rotate: 65deg;
}
.beaujolais-stain:nth-of-type(4) {
  width: 76px;
  bottom: 9%;
  left: -22px;
}
.beaujolais-stain:nth-of-type(5) {
  width: 60px;
  top: 38%;
  right: -24px;
  rotate: 200deg;
}
/* Bouchon plat : un corps clair et le bout teinté par le vin. */
.beaujolais-cork {
  --dx: 60px;
  --peak: -38vh;
  --spin: 540deg;
  position: absolute;
  bottom: -28px;
  width: 13px;
  height: 20px;
  border-radius: 3px;
  background: linear-gradient(#d3a15f 0 70%, var(--wine) 70%);
  opacity: 0;
  animation: beaujolais-pop 9s infinite;
}
.beaujolais-cork:nth-of-type(1) {
  left: 9%;
}
.beaujolais-cork:nth-of-type(2) {
  left: 84%;
  --dx: -80px;
  --peak: -55vh;
  --spin: -620deg;
  animation-delay: 2.3s;
}
.beaujolais-cork:nth-of-type(3) {
  left: 38%;
  --dx: -45px;
  --peak: -26vh;
  --spin: -400deg;
  animation-delay: 4.7s;
}
.beaujolais-cork:nth-of-type(4) {
  left: 62%;
  --dx: 55px;
  --peak: -47vh;
  --spin: 700deg;
  animation-delay: 6.8s;
}
/* Un saut bref, puis le bouchon attend son tour sous l'écran. */
@keyframes beaujolais-pop {
  0% {
    transform: translate(0, 0) rotate(0deg);
    opacity: 0.9;
    animation-timing-function: cubic-bezier(0.2, 0.7, 0.4, 1);
  }
  13% {
    transform: translate(calc(var(--dx) * 0.5), var(--peak)) rotate(calc(var(--spin) * 0.5));
    animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.3);
  }
  26% {
    transform: translate(var(--dx), 0) rotate(var(--spin));
    opacity: 0.9;
  }
  27%,
  100% {
    transform: translate(var(--dx), 0) rotate(var(--spin));
    opacity: 0;
  }
}
</style>

<style>
[data-festival='beaujolais'] {
  background: linear-gradient(180deg, rgb(142 21 56 / 0.2), rgb(142 21 56 / 0.04) 70%);
  box-shadow: inset 0 2px 0 rgb(142 21 56 / 0.75);
}
</style>
