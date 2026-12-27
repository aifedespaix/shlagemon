<script setup lang="ts">
import { formatCompact } from '~/utils/formatCompact'

defineProps<{ amount: number }>()
const { t, locale } = useI18n()
</script>

<template>
  <span class="pointer-events-none absolute inset-0 z-3 flex items-center justify-center" aria-hidden="true">
    <span class="xp-pop whitespace-nowrap rounded-full bg-violet-600 px-2.5 py-1 text-sm text-white font-extrabold leading-none tabular-nums ring-2 ring-white dark:bg-violet-500 dark:ring-gray-900">
      {{ t('components.shlagemon.XpGainPop.gain', { xp: formatCompact(amount, locale) }) }}
    </span>
  </span>
</template>

<style scoped>
/* Surgit, tient le temps d'être lu, puis s'envole. Même durée que MULTI_EXP_GAIN_MS. */
.xp-pop {
  animation: xp-pop 1.5s ease-out forwards;
}
@keyframes xp-pop {
  0% {
    opacity: 0;
    transform: translateY(8px) scale(0.6);
  }
  12% {
    opacity: 1;
    transform: translateY(0) scale(1.18);
  }
  22%,
  72% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
  100% {
    opacity: 0;
    transform: translateY(-14px) scale(0.95);
  }
}
/* Mouvement réduit : la pastille reste fixe, le store la retire. */
:global(html.reduce-motion .xp-pop) {
  animation: none;
}
@media (prefers-reduced-motion: reduce) {
  :global(html:not(.reduce-motion-off) .xp-pop) {
    animation: none;
  }
}
</style>
