<script setup lang="ts">
import type { VillageZone } from '~/type/zone'

/**
 * Door of a village on the map's zone card: a square button with no name (like
 * the zone arrows), the name shows on the village card it opens. A dot says
 * where the village stands: green tick when everything is done, n/total else.
 */
const props = defineProps<{ village: VillageZone }>()
defineEmits<{ open: [] }>()
const { t } = useI18n()
const { objectives, doneCount } = useVillageProgress(() => props.village)
const allDone = computed(() => objectives.value.length > 0 && doneCount.value === objectives.value.length)
</script>

<template>
  <button
    v-tooltip="t(village.name)"
    type="button"
    class="vdoor"
    :class="{ 'is-complete': allDone }"
    :aria-label="t('components.panel.Map.openVillage', { village: t(village.name) })"
    @click="$emit('open')"
  >
    <span class="i-carbon:home vdoor__ico" aria-hidden="true" />
    <span v-if="objectives.length" class="vdoor__tag tabular-nums" aria-hidden="true">
      <span v-if="allDone" class="i-carbon:checkmark" />
      <template v-else>{{ doneCount }}/{{ objectives.length }}</template>
    </span>
  </button>
</template>

<style scoped>
.vdoor {
  position: relative;
  flex: none;
  display: inline-grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  border: 1px solid rgb(214 161 74 / 0.6);
  border-radius: 0.625rem;
  background: rgb(230 162 60 / 0.16);
  color: #a76a0c;
  cursor: pointer;
}
.dark .vdoor {
  color: #f0c27a;
}
.vdoor:hover {
  background: rgb(230 162 60 / 0.3);
}
.vdoor:focus-visible {
  outline: 2px solid rgb(var(--brand-solid));
  outline-offset: 2px;
}
.vdoor__ico {
  width: 1.4rem;
  height: 1.4rem;
}
.vdoor__tag {
  position: absolute;
  right: -0.35rem;
  bottom: -0.4rem;
  display: inline-flex;
  align-items: center;
  min-width: 1.1rem;
  padding: 0 0.3rem;
  border-radius: 9999px;
  background: #d9902a;
  color: #fff;
  font-size: 0.625rem;
  font-weight: 700;
  line-height: 1.1rem;
  justify-content: center;
}
.vdoor.is-complete {
  border-color: rgb(16 185 129 / 0.6);
  background: rgb(16 185 129 / 0.14);
  color: rgb(5 150 105);
}
.dark .vdoor.is-complete {
  color: rgb(52 211 153);
}
.vdoor.is-complete .vdoor__tag {
  background: rgb(16 185 129);
}
</style>
