<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/** Fiche : marquer Terminé (ce Shlagémon ou toute sa lignée) ou le remettre en cours. */
const props = defineProps<{ mon: DexShlagemon }>()
const { t } = useI18n()
const finished = useDexFinishedStore()
const mates = computed(() => finished.lineageMons(props.mon).filter(m => m.id !== props.mon.id && !!m.finished === !props.mon.finished))
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <UiButton
      :type="mon.favorite ? 'primary' : undefined"
      variant="outline"
      class="flex items-center justify-center gap-2"
      @click="finished.toggleFavorite(mon)"
    >
      <span :class="mon.favorite ? 'i-carbon:star-filled text-amber-500' : 'i-carbon:star'" aria-hidden="true" />
      {{ mon.favorite ? t('components.shlagemon.FinishToggle.unfavorite') : t('components.shlagemon.FinishToggle.favorite') }}
    </UiButton>
    <UiButton
      :disabled="!!mon.favorite"
      :type="mon.finished ? undefined : 'primary'"
      variant="outline"
      class="flex items-center justify-center gap-2"
      @click="finished.toggle(mon)"
    >
      <span :class="mon.finished ? 'i-carbon:undo' : 'i-carbon:checkmark-filled'" aria-hidden="true" />
      {{ mon.finished ? t('components.shlagemon.FinishToggle.reopen') : t('components.shlagemon.FinishToggle.finish') }}
    </UiButton>
    <button
      v-if="mates.length && !mon.favorite"
      type="button"
      class="text-left text-xs text-gray-600 underline dark:text-gray-400"
      @click="finished.toggleLineage(mon)"
    >
      {{ mon.finished ? t('components.shlagemon.FinishToggle.reopenLineage', mates.length) : t('components.shlagemon.FinishToggle.finishLineage', mates.length) }}
    </button>
    <p class="text-xs opacity-70">
      {{ mon.favorite ? t('components.shlagemon.FinishToggle.favHint') : mon.finished ? t('components.shlagemon.FinishToggle.onHint') : t('components.shlagemon.FinishToggle.offHint') }}
    </p>
  </div>
</template>
