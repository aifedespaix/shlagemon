<script setup lang="ts">
import type { VillageZone } from '~/type/zone'

/**
 * Door of a village on the map's zone card: fills the left half of the footer
 * (« Village » label, or the village name when the zone has several; icon only for
 * several on a phone). A badge says
 * where the village stands: green tick when everything is done, n/total else.
 */
const props = defineProps<{ village: VillageZone, named?: boolean }>()
defineEmits<{ open: [] }>()
const { t } = useI18n()
const ui = useUIStore()
/** Two doors on a phone would truncate both names: the icon and the count are enough. */
const iconOnly = computed(() => props.named && ui.isMobile)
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
    <span :class="village.requiresLaboratoryUnlock ? 'i-carbon:chemistry' : 'i-carbon:home'" class="vdoor__ico" aria-hidden="true" />
    <span v-if="!iconOnly" class="vdoor__name">{{ named ? t(village.name) : t('components.panel.Map.village') }}</span>
    <span v-if="objectives.length" class="vdoor__tag tabular-nums" aria-hidden="true">
      <span v-if="allDone" class="i-carbon:checkmark" />
      <template v-else>{{ doneCount }}/{{ objectives.length }}</template>
    </span>
  </button>
</template>

<style scoped>
.vdoor {
  flex: 1;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  min-height: 2.75rem;
  padding: 0 0.5rem;
  font-size: 0.875rem;
  font-weight: 700;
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
.vdoor__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vdoor__tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.1rem;
  padding: 0 0.3rem;
  border-radius: 9999px;
  background: #d9902a;
  color: #fff;
  font-size: 0.6875rem;
  font-weight: 700;
  line-height: 1.1rem;
}
.vdoor.is-complete {
  border-color: rgb(16 185 129 / 0.6);
  background: rgb(16 185 129 / 0.14);
  color: rgb(5 150 105);
}
.dark .vdoor.is-complete {
  color: rgb(52 211 153);
}
.vdoor.is-complete .vdoor__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vdoor__tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.1rem;
  padding: 0 0.3rem;
  border-radius: 9999px;
  background: #d9902a;
  color: #fff;
  font-size: 0.6875rem;
  font-weight: 700;
  line-height: 1.1rem;
}
</style>
