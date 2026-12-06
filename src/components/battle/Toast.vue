<script setup lang="ts">
/**
 * Effectiveness message ("C'est super efficace !") shown above a Shlagémon.
 * It sits in the upper part of the sprite so it never covers the floating
 * damage numbers, which appear next to the name.
 */
const { message, variant } = defineProps<{
  /** Text to display. */
  message: string
  /** Visual variant: high = super effective, low = not very effective. */
  variant?: 'high' | 'low' | 'normal'
}>()

const variantClasses = computed(() => {
  switch (variant) {
    case 'high':
      return 'text-red-100 bg-red-800/70'
    case 'low':
      return 'text-blue-100 bg-blue-800/70'
    default:
      return 'bg-white/90 dark:bg-gray-800/90'
  }
})

// Rotation portée par un conteneur séparé : la keyframe anime son propre élément
// et n'écrase donc plus l'inclinaison aléatoire.
const rotation = (Math.random() * 5 + 8) * (Math.random() > 0.5
  ? 1
  : -1)
</script>

<template>
  <div
    class="pointer-events-none absolute left-1/2 top-[15%] z-100 -translate-x-1/2"
    aria-hidden="true"
  >
    <div :style="{ transform: `rotate(${rotation}deg)` }">
      <div class="battle-toast battle-toast-text whitespace-nowrap rounded px-2 py-1 text-xs font-bold" :class="variantClasses">
        {{ message }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.battle-toast {
  animation: toast-pop 1.4s ease forwards;
}
.battle-toast-text {
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.5);
}
@keyframes toast-pop {
  0% {
    opacity: 0;
    transform: translateY(8px) scale(0.6);
  }
  15% {
    opacity: 1;
    transform: translateY(0) scale(1.1);
  }
  25% {
    transform: translateY(0) scale(1);
  }
  80% {
    opacity: 1;
    transform: translateY(-4px) scale(1);
  }
  100% {
    opacity: 0;
    transform: translateY(-12px) scale(1);
  }
}
</style>
