<script setup lang="ts">
import type { VillageZone } from '~/type/zone'

/**
 * Door of a village on the map's zone card: the way in, plus what the player
 * already did there (same goals as the village's own progress block), so one
 * glance tells whether the village is finished.
 */
const props = defineProps<{ village: VillageZone }>()
defineEmits<{ enter: [] }>()
const { t } = useI18n()
const { objectives, doneCount, percent } = useVillageProgress(() => props.village)
const allDone = computed(() => objectives.value.length > 0 && doneCount.value === objectives.value.length)

type State = 'done' | 'doing' | 'todo' | 'locked'
function stateOf(o: { done: boolean, locked?: boolean, ratio: number }): State {
  if (o.done)
    return 'done'
  if (o.locked)
    return 'locked'
  return o.ratio > 0
    ? 'doing'
    : 'todo'
}
</script>

<template>
  <div class="vdoor" :class="{ 'is-complete': allDone }">
    <button type="button" class="vdoor__enter" @click="$emit('enter')">
      <span class="i-carbon:home flex-none" aria-hidden="true" />
      <span class="min-w-0 flex-1 truncate">{{ t('components.panel.Map.village') }} <b>{{ t(village.name) }}</b></span>
      <span class="vdoor__go">{{ t('components.panel.Map.enter') }} <span class="i-carbon:chevron-right" aria-hidden="true" /></span>
    </button>
    <div v-if="objectives.length" class="vdoor__progress">
      <div class="vdoor__head">
        <span class="vdoor__title">
          <span v-if="allDone" class="i-carbon:checkmark-filled" aria-hidden="true" />
          {{ allDone ? t('components.panel.Map.villageComplete') : t('components.panel.Map.villageProgress') }}
        </span>
        <span class="vdoor__count tabular-nums">{{ doneCount }}/{{ objectives.length }}</span>
      </div>
      <div class="vdoor__bar" role="progressbar" :aria-valuenow="percent" aria-valuemin="0" aria-valuemax="100" :aria-label="t('components.panel.Map.villageProgress')">
        <i :style="{ width: `${percent}%` }" />
      </div>
      <ul class="vdoor__list">
        <li v-for="o in objectives" :key="o.id" class="vdoor__item" :class="`is-${stateOf(o)}`">
          <span :class="o.locked ? 'i-carbon:locked' : o.done ? 'i-carbon:checkmark-filled' : o.icon" class="vdoor__ico" aria-hidden="true" />
          <span class="min-w-0 flex-1">
            <span class="vdoor__label">{{ o.label }}</span>
            <span class="vdoor__value">{{ o.locked ? t('components.village.Progress.lockedHint') : o.value }}</span>
          </span>
          <span class="sr-only">{{ t(`components.village.Progress.${stateOf(o)}`) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.vdoor__enter {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 0.5rem;
  padding: 0.625rem 1rem;
  border: 0;
  background: transparent;
  color: inherit;
  font-size: 0.8125rem;
  text-align: left;
  cursor: pointer;
}
.vdoor__enter:hover {
  background: rgb(230 162 60 / 0.2);
}
.vdoor__enter:focus-visible {
  outline: 2px solid rgb(var(--brand-solid));
  outline-offset: -2px;
}
.vdoor__enter b {
  color: #a76a0c;
}
.dark .vdoor__enter b {
  color: #f0c27a;
}
.vdoor__go {
  display: inline-flex;
  flex: none;
  align-items: center;
  font-weight: 700;
}
.vdoor__progress {
  padding: 0 1rem 0.75rem;
}
.vdoor__head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: 0.6875rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  opacity: 0.85;
}
.vdoor__title {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
}
.vdoor__bar {
  height: 6px;
  margin: 0.3rem 0 0.5rem;
  border-radius: 3px;
  background: rgb(148 163 184 / 0.3);
  overflow: hidden;
}
.vdoor__bar i {
  display: block;
  height: 100%;
  background: #d9902a;
  transition: width 0.4s ease;
}
.vdoor.is-complete .vdoor__bar i {
  background: rgb(16 185 129);
}
.vdoor.is-complete .vdoor__title {
  color: rgb(5 150 105);
}
.dark .vdoor.is-complete .vdoor__title {
  color: rgb(52 211 153);
}
.vdoor__list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
  gap: 0.3rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.vdoor__item {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.3rem 0.45rem;
  border-radius: 0.5rem;
  border: 1px solid transparent;
  background: rgb(148 163 184 / 0.14);
  font-size: 0.75rem;
  line-height: 1.2;
}
.vdoor__label,
.vdoor__value {
  display: block;
  overflow: hidden;
}
.vdoor__value {
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vdoor__label {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  font-weight: 600;
}
.vdoor__value {
  font-size: 0.6875rem;
  opacity: 0.75;
}
.vdoor__ico {
  flex: none;
  width: 1.1rem;
  height: 1.1rem;
  opacity: 0.6;
}
.vdoor__item.is-done {
  background: rgb(16 185 129 / 0.14);
  border-color: rgb(16 185 129 / 0.35);
}
.vdoor__item.is-done .vdoor__ico {
  color: rgb(16 185 129);
  opacity: 1;
}
.vdoor__item.is-done .vdoor__value {
  color: rgb(5 150 105);
  opacity: 1;
}
.dark .vdoor__item.is-done .vdoor__value {
  color: rgb(52 211 153);
}
.vdoor__item.is-doing {
  background: rgb(230 162 60 / 0.18);
  border-color: rgb(217 144 42 / 0.45);
}
.vdoor__item.is-doing .vdoor__ico {
  color: #d9902a;
  opacity: 1;
}
.vdoor__item.is-locked {
  background: transparent;
  border: 1px dashed rgb(148 163 184 / 0.6);
  opacity: 0.65;
}
</style>
