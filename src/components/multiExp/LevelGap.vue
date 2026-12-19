<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/**
 * Pastille « +N niv. pour être éligible » d'un Shlagémon trop faible pour le
 * Multi-EXP avec le principal actuel. Rien ne s'affiche s'il est éligible.
 */
const props = defineProps<{ mon: DexShlagemon }>()
const { t } = useI18n()
const store = useMultiExpStore()
const need = computed(() => store.levelsToEligible(props.mon))
</script>

<template>
  <span v-if="need > 0" class="gap" :title="t('components.multiExp.LevelGap.title', { n: need })">
    <span class="i-carbon:arrow-up" aria-hidden="true" />
    {{ t('components.multiExp.LevelGap.label', { n: need }) }}
  </span>
</template>

<style scoped>
.gap {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  width: fit-content;
  max-width: 100%;
  border-radius: 999px;
  padding: 0.1rem 0.5rem;
  font-size: 0.7rem;
  font-weight: 700;
  line-height: 1.2;
  background: rgb(217 119 6 / 0.18);
  color: rgb(146 64 14);
}
.dark .gap {
  background: rgb(217 119 6 / 0.3);
  color: rgb(253 224 71);
}
</style>
