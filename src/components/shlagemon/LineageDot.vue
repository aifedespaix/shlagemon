<script setup lang="ts">
/**
 * Pastille de lignée posée sur le sprite d'un Shlagémon du Shlagédex :
 * orange avec le nombre de formes manquantes, verte avec une coche quand la
 * lignée est complète. Invisible pour une espèce sans évolution.
 */
const props = defineProps<{ baseId: string }>()
const { t } = useI18n()
const lineage = useLineageStore()
const status = computed(() => lineage.statusOf(props.baseId))
const label = computed(() => {
  const s = status.value
  if (s.complete)
    return t('components.shlagemon.LineageDot.complete')
  return t('components.shlagemon.LineageDot.missing', { n: s.missing.length }, s.missing.length)
})
</script>

<template>
  <span
    v-if="!status.single"
    v-tooltip="label"
    role="img"
    class="lineage-dot"
    :class="status.complete ? 'is-complete' : 'is-missing'"
    :aria-label="label"
  >
    <span v-if="status.complete" class="i-carbon-checkmark" aria-hidden="true" />
    <template v-else>{{ status.missing.length }}</template>
  </span>
</template>

<style scoped>
.lineage-dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 0.9rem;
  height: 0.9rem;
  border-radius: 999px;
  font-size: 0.6rem;
  font-weight: 700;
  line-height: 1;
  color: #fff;
  box-shadow: 0 0 0 1.5px rgb(255 255 255 / 0.95);
}
.dark .lineage-dot {
  box-shadow: 0 0 0 1.5px rgb(17 24 39 / 0.95);
}
.is-missing {
  background: rgb(217 119 6);
}
.is-complete {
  background: rgb(5 150 105);
  font-size: 0.65rem;
}
</style>
