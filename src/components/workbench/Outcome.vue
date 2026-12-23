<script setup lang="ts">
import type { CraftOutcome } from '~/stores/workbench'
import type { Item } from '~/type/item'
import { allItems } from '~/data/items'

const props = defineProps<{ outcome: CraftOutcome }>()
const { t } = useI18n()

const good = computed(() => ['crafted', 'fused', 'forged'].includes(props.outcome.kind))
const message = computed(() => {
  const out = props.outcome
  const item = 'item' in out
    ? (allItems as readonly Item[]).find(i => i.id === out.item)
    : undefined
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
  </p>
</template>
