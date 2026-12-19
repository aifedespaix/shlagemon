<script setup lang="ts">
import type { Item } from '~/type/item'
import type { WantedSlot } from '~/utils/emmosuce'

/** Un objet recherché, en post-it jaune : quantité, bonus, bouton Donner. */
const props = defineProps<{ wanted: WantedSlot, item?: Item, have: number }>()
const emit = defineEmits<{ (e: 'give'): void }>()
const { t } = useI18n()
const ok = computed(() => props.have >= props.wanted.qty)
const ratio = computed(() => Math.min(100, Math.round(100 * props.have / props.wanted.qty)))
</script>

<template>
  <li class="note flex flex-col gap-1.5 rounded-xl px-3 py-2.5" :class="{ done: wanted.claimed }">
    <template v-if="wanted.claimed">
      <b class="label">{{ t('components.panel.Emmosuce.wanted.done') }}</b>
      <span class="title">{{ wanted.qty }} × {{ t(item?.name ?? wanted.itemId) }}</span>
    </template>
    <template v-else>
      <b class="label">{{ t('components.panel.Emmosuce.wanted.label') }}</b>
      <span class="title">{{ wanted.qty }} × {{ t(item?.name ?? wanted.itemId) }}</span>
      <div class="track" role="progressbar" :aria-valuenow="ratio" aria-valuemin="0" aria-valuemax="100" :aria-label="t('components.panel.Emmosuce.wanted.title')">
        <i :style="{ width: `${ratio}%` }" />
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <span class="have text-xs font-bold">{{ t('components.panel.Emmosuce.wanted.have', { n: have, bonus: wanted.bonus }) }}</span>
        <button type="button" class="give" :disabled="!ok" @click="emit('give')">
          {{ t('components.panel.Emmosuce.wanted.give') }}
        </button>
      </div>
    </template>
  </li>
</template>

<style scoped>
.note {
  background: #ffd23f;
  color: #1a0d00;
  list-style: none;
}
.note.done {
  background: rgb(148 163 184 / 0.18);
  color: inherit;
  opacity: 0.8;
}
.label {
  font-size: 0.7rem;
  font-weight: 900;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.75;
}
.title {
  font-size: 1rem;
  font-weight: 900;
}
.track {
  height: 6px;
  border-radius: 9px;
  background: rgb(0 0 0 / 0.15);
  overflow: hidden;
}
.track i {
  display: block;
  height: 100%;
  background: #1a0d00;
}
.have {
  flex: 1 1 9rem;
}
.give {
  margin-left: auto;
  min-height: 2.5rem;
  padding: 0 1rem;
  flex: none;
  border: 0;
  border-radius: 0.6rem;
  background: #1a0d00;
  color: #fff;
  font-weight: 700;
  cursor: pointer;
}
.give:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
