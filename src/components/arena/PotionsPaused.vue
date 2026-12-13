<script setup lang="ts">
/**
 * Rappel discret : en arène, les potions de stat sont en pause (aucun bonus,
 * durée gelée) et reprennent à la sortie. Visible seulement s'il y a quelque chose en pause.
 */
const { t } = useI18n()
const dex = useShlagedexStore()
const auto = useAutoPotionStore()

const visible = computed(() => dex.effectsSuspended && (dex.effects.length > 0 || auto.activeCount > 0))
</script>

<template>
  <div
    v-if="visible"
    v-tooltip="t('components.arena.PotionsPaused.tooltip')"
    class="mx-2 mt-1 w-fit flex shrink-0 items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 text-xs text-gray-600 dark:bg-white/10 dark:text-gray-300"
    role="status"
    tabindex="0"
  >
    <span class="i-carbon-pause-filled text-sm" aria-hidden="true" />
    {{ t('components.arena.PotionsPaused.label') }}
  </div>
</template>
