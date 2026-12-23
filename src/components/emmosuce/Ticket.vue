<script setup lang="ts">
import type { UselessReason } from '~/utils/emmosuce'

export interface TicketLine {
  id: string
  qty: number
  name: string
  reason: UselessReason
  reasonText: string
  points: number
}

/** Le don du moment : la liste de l'inutile certain (elle seule défile) et son bouton. */
const props = defineProps<{ lines: TicketLine[], count: number, points: number, lost: number }>()
const emit = defineEmits<{ (e: 'give'): void, (e: 'choose'): void }>()
const { t } = useI18n()
const empty = computed(() => !props.lines.length)
</script>

<template>
  <section class="flex flex-col rounded-2xl bg-[#f6f3ea] p-2.5 text-[#1a211d] dark:bg-[#1d2620] dark:text-[#e7efe9]">
    <h3 class="flex items-baseline justify-between gap-2 text-sm font-bold">
      {{ t('components.panel.Emmosuce.ticket.title') }}
      <span v-if="!empty" class="text-[11px] font-normal opacity-70">{{ t('components.panel.Emmosuce.sticky.count', { n: count }, count) }}</span>
    </h3>
    <ul v-if="!empty" class="tiny-scrollbar m-0 min-h-0 flex-1 list-none overflow-y-auto p-0">
      <li v-for="l in lines" :key="l.id" class="line">
        <span class="min-w-0">
          {{ l.qty }} × {{ t(l.name) }}
          <small class="block truncate text-[11px] opacity-65">{{ l.reasonText }}</small>
        </span>
        <span class="font-bold tabular-nums">+{{ l.points }}</span>
      </li>
    </ul>
    <p v-else class="m-auto px-2 text-center text-sm opacity-80">
      {{ t('components.panel.Emmosuce.ticket.empty') }}
    </p>
    <p v-if="lost" class="mt-1 text-xs text-amber-700 dark:text-amber-300">
      {{ t('components.panel.Emmosuce.recap.capped', { n: lost }) }}
    </p>
    <UiButton v-if="!empty" class="mt-2" variant="plain" block data-testid="emm-give-all" @click="emit('give')">
      {{ t('components.panel.Emmosuce.donate.all', { pts: points }) }}
    </UiButton>
    <button type="button" class="mt-1 self-center py-1 text-xs font-semibold underline underline-offset-4" @click="emit('choose')">
      {{ t('components.panel.Emmosuce.donate.choose') }}
    </button>
  </section>
</template>

<style scoped>
.line {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.25rem 0;
  font-size: 0.8rem;
  border-bottom: 1px dashed rgb(127 127 127 / 0.45);
}
</style>
