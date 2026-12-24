<script setup lang="ts">
import type { CraftOutcome } from '~/stores/workbench'
import type { Item } from '~/type/item'
import { allItems } from '~/data/items'
import { itemEffect } from '~/utils/itemEffect'

const props = defineProps<{ outcome: CraftOutcome, details?: boolean }>()
const { t } = useI18n()

const good = computed(() => ['crafted', 'fused', 'forged'].includes(props.outcome.kind))
const found = computed(() => {
  const out = props.outcome
  return 'item' in out
    ? (allItems as readonly Item[]).find(i => i.id === out.item)
    : undefined
})
/** Ce que fait l'objet qu'on vient d'obtenir. */
const effect = computed(() => props.details && good.value && found.value
  ? itemEffect(found.value, t)
  : '')
const message = computed(() => {
  const out = props.outcome
  const item = found.value
  return t(`components.workbench.Outcome.${out.kind}`, {
    item: item
      ? t(item.name)
      : '',
    qty: out.kind === 'fused' || out.kind === 'forged'
      ? out.qty
      : 0,
  })
})
</script>

<template>
  <p
    class="mb-2 rounded-lg px-3 py-2 text-center text-sm font-bold"
    :class="good ? 'bg-emerald-500/15' : 'bg-amber-500/15'"
    role="status"
  >
    {{ message }}
    <span v-if="effect" class="block text-xs font-normal" data-test="effect">{{ effect }}</span>
  </p>
</template>
