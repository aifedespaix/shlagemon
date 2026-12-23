<script setup lang="ts">
import type { Item } from '~/type/item'
import type { WantedSlot } from '~/utils/emmosuce'
import { AUTO_POTION_STATS } from '~/stores/autoPotion'

/** Un objet recherché, en post-it jaune d'une ligne : quantité, bonus, bouton Donner. */
const props = defineProps<{ wanted: WantedSlot, item?: Item, have: number }>()
const emit = defineEmits<{ (e: 'give'): void }>()
const { t } = useI18n()
const auto = useAutoPotionStore()
/** Les potions auto boivent justement cet objet. */
const drunk = computed(() => AUTO_POTION_STATS.some((stat) => {
  const tier = auto.tiers[stat]
  return tier !== null && auto.itemFor(stat, tier)?.id === props.wanted.itemId
}))
const held = computed(() => auto.heldQty(props.wanted.itemId) > 0)
function toggleHold() {
  if (held.value)
    auto.release(props.wanted.itemId)
  else
    auto.hold(props.wanted.itemId, props.wanted.qty)
}
const ok = computed(() => props.have >= props.wanted.qty)
</script>

<template>
  <li class="note rounded-xl py-1.5 pl-3 pr-1.5" :class="{ done: wanted.claimed }">
    <div class="flex items-center gap-2">
      <div class="min-w-0 flex-1">
        <b class="block truncate text-sm">{{ wanted.qty }} × {{ t(item?.name ?? wanted.itemId) }}</b>
        <span class="block text-[11px] font-semibold">{{ wanted.claimed ? t('components.panel.Emmosuce.wanted.done') : t('components.panel.Emmosuce.wanted.have', { n: have, bonus: wanted.bonus }) }}</span>
      </div>
      <button v-if="!wanted.claimed" type="button" class="give" :disabled="!ok" @click="emit('give')">
        {{ t('components.panel.Emmosuce.wanted.give') }}
      </button>
    </div>
    <div v-if="drunk && !wanted.claimed" class="auto mt-1 flex items-center gap-2 pt-1">
      <span class="min-w-0 flex flex-1 items-start gap-1 text-[11px] font-bold">
        <span :class="held ? 'i-carbon-locked' : 'i-carbon-flash'" class="mt-0.5 shrink-0" aria-hidden="true" />
        {{ t(held ? 'components.emmosuce.WantedNote.held' : 'components.emmosuce.WantedNote.drunk') }}
      </span>
      <button type="button" class="hold" @click="toggleHold">
        {{ t(held ? 'components.emmosuce.WantedNote.release' : 'components.emmosuce.WantedNote.hold') }}
      </button>
    </div>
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
.give {
  flex: none;
  min-height: 2.5rem;
  padding: 0 0.9rem;
  border: 0;
  border-radius: 0.6rem;
  background: #1a0d00;
  color: #fff;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}
.give:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.auto {
  border-top: 1px dashed rgb(0 0 0 / 0.3);
}
.hold {
  flex: none;
  min-height: 2rem;
  padding: 0 0.6rem;
  border: 2px solid #1a0d00;
  border-radius: 0.6rem;
  background: transparent;
  color: inherit;
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
}
</style>
