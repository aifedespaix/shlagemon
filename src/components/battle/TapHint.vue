<script setup lang="ts">
/**
 * Onboarding hint drawn over the enemy until the player has hit it a few
 * times by hand: a tapping finger and a short call to action.
 */
const { t } = useI18n()
</script>

<template>
  <div class="tap-hint pointer-events-none absolute left-1/2 top-[40%] z-105 flex flex-col items-center -translate-x-1/2" role="status">
    <div class="tap-finger i-mdi:gesture-tap text-5xl text-white" aria-hidden="true" />
    <span class="mt-1 whitespace-nowrap rounded-full bg-black/60 px-3 py-1 text-sm text-white font-bold">
      {{ t('components.battle.TapHint.label') }}
    </span>
  </div>
</template>

<style scoped>
.tap-hint {
  animation: tap-hint-in 0.4s ease-out both;
}
.tap-finger {
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.6));
  animation: tap 1s ease-in-out infinite;
}
@keyframes tap-hint-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
@keyframes tap {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  40% {
    transform: translateY(6px) scale(0.9);
  }
  55% {
    transform: translateY(6px) scale(0.9);
  }
}
</style>
