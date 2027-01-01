<script setup lang="ts">
/** La plage d'en face, avant de connaître l'île : la mer, et la bouteille repêchée. */
</script>

<template>
  <svg class="beach" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <rect width="400" height="300" class="beach__sky" />
    <circle cx="250" cy="92" r="24" class="beach__sun" />
    <path d="M168 128q20-26 42-17 24-15 44 17z" class="beach__isle" />
    <rect y="126" width="400" height="90" class="beach__sea" />
    <path class="beach__swell" d="M-40 152q20-8 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0" />
    <path class="beach__swell beach__swell--near" d="M-40 180q20-9 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0" />
    <path d="M0 214q50-18 110-7t130-3 160 4v92H0z" class="beach__sand" />
    <path d="M0 214q50-18 110-7t130-3 160 4" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" />
    <g transform="translate(134 250) rotate(-16)" stroke="#15131c" stroke-width="2.5" stroke-linejoin="round">
      <path d="M0 0h38q12 0 16 7h12v10H54q-4 7-16 7H0q-6 0-6-6V6q0-6 6-6z" fill="#7cc2a0" />
      <path d="M66 6h9v12h-9z" fill="#8a5a34" />
      <path d="M6 7h28v10H6z" fill="#f4f1ea" />
    </g>
    <path d="M248 262l9 7 11-3-4 10 7 9-11 0-7 9-4-11-11-3 9-7z" fill="#e0563f" stroke="#15131c" stroke-width="2.5" stroke-linejoin="round" />
  </svg>
</template>

<style scoped>
.beach {
  --sky: #bfe3ee;
  --sun: #fff3c4;
  --isle: #5d8a77;
  --sea: #6fb7d6;
  --sand: #f0d99a;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
:global(html.dark .beach) {
  --sky: #141b3a;
  --sun: #f4f1ea;
  --isle: #0d1a26;
  --sea: #14304a;
  --sand: #7d6a45;
}
.beach__sky {
  fill: var(--sky);
}
.beach__sun {
  fill: var(--sun);
}
.beach__isle {
  fill: var(--isle);
}
.beach__sea {
  fill: var(--sea);
}
.beach__sand {
  fill: var(--sand);
}
.beach__swell {
  fill: none;
  stroke: rgb(255 255 255 / 0.5);
  stroke-width: 3;
  stroke-linecap: round;
  animation: beach-swell 4.5s ease-in-out infinite alternate;
}
.beach__swell--near {
  animation-duration: 3.2s;
  animation-direction: alternate-reverse;
}
@keyframes beach-swell {
  to {
    transform: translateX(34px);
  }
}
:global(html.reduce-motion .beach *) {
  animation: none;
}
</style>
