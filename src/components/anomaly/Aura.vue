<script setup lang="ts">
/**
 * L'aura violette de l'anomalie autour d'un portrait : halo et bouffées qui
 * montent (la puanteur). Inactive, elle laisse le contenu tel quel.
 */
defineProps<{ active?: boolean }>()
</script>

<template>
  <div class="relative h-full min-h-0 w-full" :class="{ on: active }" :data-aura="active || undefined">
    <template v-if="active">
      <i class="glow" aria-hidden="true" />
      <i v-for="n in 5" :key="n" class="puff" :class="`p${n}`" aria-hidden="true" />
    </template>
    <div class="content relative h-full min-h-0 w-full">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.on {
  isolation: isolate;
}
/* Halo du portrait : fixe, rendu une fois ; seules les couches derrière lui bougent. */
.on .content {
  filter: drop-shadow(0 0 4px rgb(192 77 255 / 0.95)) drop-shadow(0 0 14px rgb(147 51 234 / 0.7));
}
.glow,
.puff {
  position: absolute;
  pointer-events: none;
  border-radius: 50%;
  z-index: -1;
}
.glow {
  inset: 0;
  background: radial-gradient(closest-side, rgb(168 60 240 / 0.6), rgb(168 60 240 / 0.25) 65%, transparent);
  animation: glow 2.2s ease-in-out infinite alternate;
}
.puff {
  bottom: 8%;
  width: 46%;
  aspect-ratio: 1;
  background: radial-gradient(closest-side, rgb(192 77 255 / 0.75), transparent);
  opacity: 0;
  animation: rise 3.6s ease-in infinite;
}
.p1 {
  left: 2%;
}
.p2 {
  left: 52%;
  animation-delay: 0.7s;
}
.p3 {
  left: 24%;
  animation-delay: 1.5s;
}
.p4 {
  left: -6%;
  animation-delay: 2.2s;
}
.p5 {
  left: 60%;
  animation-delay: 2.9s;
}
@keyframes glow {
  from {
    opacity: 0.55;
    transform: scale(0.94);
  }
  to {
    opacity: 1;
    transform: scale(1.04);
  }
}
@keyframes rise {
  0% {
    opacity: 0;
    transform: translateY(0) scale(0.5);
  }
  30% {
    opacity: 0.9;
  }
  100% {
    opacity: 0;
    transform: translateY(-190%) scale(1.25);
  }
}
html.reduce-motion .glow,
html.reduce-motion .puff {
  animation: none;
}
</style>
