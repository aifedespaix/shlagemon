<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/**
 * Lignée évolutive du Shlagémon : toutes ses formes (pré-évolutions, évolutions
 * et branches), avec celles que le joueur possède et celles qui manquent.
 * Rien n'est affiché pour une espèce sans évolution.
 */
const props = defineProps<{ mon: DexShlagemon }>()
const { t } = useI18n()
const lineage = useLineageStore()
const status = computed(() => lineage.statusOf(props.mon.base.id))
const owned = computed(() => new Set(status.value.owned.map(m => m.id)))
const summary = computed(() => {
  const s = status.value
  if (s.complete)
    return t('components.shlagemon.detail.Lineage.complete')
  return t('components.shlagemon.detail.Lineage.missing', { n: s.missing.length }, s.missing.length)
})
</script>

<template>
  <ShlagemonDetailBlock v-if="!status.single" :title="t('components.shlagemon.detail.Lineage.title')">
    <p
      class="lineage-state"
      :class="status.complete ? 'is-complete' : 'is-missing'"
    >
      <span :class="status.complete ? 'i-carbon-checkmark-filled' : 'i-carbon-warning-filled'" aria-hidden="true" />
      <span class="flex-1">{{ summary }}</span>
      <span class="text-xs font-mono">{{ status.owned.length }}/{{ status.members.length }}</span>
    </p>
    <ul class="flex flex-wrap gap-1.5">
      <li
        v-for="m in status.members"
        :key="m.id"
        class="form"
        :class="owned.has(m.id) ? 'is-owned' : 'is-absent'"
      >
        <span class="h-7 w-7 shrink-0">
          <ShlagemonImage v-if="lineage.knownIds.has(m.id)" :id="m.id" :alt="t(m.name)" class="h-full w-full object-contain" />
          <span v-else class="h-full w-full flex items-center justify-center text-base" aria-hidden="true">?</span>
        </span>
        <span class="truncate">{{ lineage.knownIds.has(m.id) ? t(m.name) : t('components.shlagemon.detail.Lineage.unknown') }}</span>
        <span
          :class="owned.has(m.id) ? 'i-carbon-checkmark text-emerald-600 dark:text-emerald-400' : 'i-carbon-circle-dash opacity-60'"
          :aria-label="owned.has(m.id) ? t('components.shlagemon.detail.Lineage.owned') : t('components.shlagemon.detail.Lineage.notOwned')"
          role="img"
        />
      </li>
    </ul>
  </ShlagemonDetailBlock>
</template>

<style scoped>
.lineage-state {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2.25rem;
  border-radius: 0.5rem;
  padding: 0.25rem 0.75rem;
  font-size: 0.875rem;
  font-weight: 600;
}
.lineage-state.is-complete {
  background: rgb(5 150 105 / 0.14);
  color: rgb(4 120 87);
}
.lineage-state.is-missing {
  background: rgb(217 119 6 / 0.14);
  color: rgb(180 83 9);
}
.dark .lineage-state.is-complete {
  color: rgb(110 231 183);
}
.dark .lineage-state.is-missing {
  color: rgb(252 211 77);
}
.form {
  display: inline-flex;
  min-width: 0;
  max-width: 100%;
  align-items: center;
  gap: 0.375rem;
  border-radius: 0.5rem;
  padding: 0.125rem 0.5rem 0.125rem 0.25rem;
  font-size: 0.8rem;
  font-weight: 600;
  background: rgb(0 0 0 / 0.05);
}
.dark .form {
  background: rgb(255 255 255 / 0.07);
}
.form.is-absent {
  border: 1px dashed rgb(107 114 128 / 0.6);
  background: transparent;
  color: rgb(107 114 128);
}
.form.is-absent :deep(img) {
  filter: grayscale(1) brightness(0.6);
  opacity: 0.6;
}
</style>
