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

/** Le don du moment, en ticket de caisse : l'inutile certain, le total, un bouton. */
const props = defineProps<{ lines: TicketLine[], points: number, lost: number }>()
const emit = defineEmits<{ (e: 'give'): void, (e: 'choose'): void }>()
const { t } = useI18n()
const empty = computed(() => !props.lines.length)
</script>

<template>
  <div class="ticket-wrap">
    <div class="ticket bg-[#f6f3ea] text-[#1a211d] dark:bg-[#1d2620] dark:text-[#e7efe9]">
      <h3 class="text-center font-bold">
        {{ t('components.panel.Emmosuce.ticket.title') }}
      </h3>
      <p class="sub">
        {{ t('components.panel.Emmosuce.ticket.sub') }}
      </p>
      <template v-if="!empty">
        <ul class="mono">
          <li v-for="l in lines" :key="l.id" class="line">
            <span class="min-w-0">
              {{ l.qty }} × {{ t(l.name) }}
              <small class="block text-[11px] font-sans opacity-65">{{ l.reasonText }}</small>
            </span>
            <span class="font-bold tabular-nums">+{{ l.points }}</span>
          </li>
        </ul>
        <p class="mono total">
          <span>{{ t('components.panel.Emmosuce.ticket.total') }}</span>
          <span class="tabular-nums">+{{ points }} pts</span>
        </p>
        <p v-if="lost" class="mb-2 text-xs text-amber-700 dark:text-amber-300">
          {{ t('components.panel.Emmosuce.recap.capped', { n: lost }) }}
        </p>
        <UiButton variant="plain" block @click="emit('give')">
          {{ t('components.panel.Emmosuce.donate.useless') }}
        </UiButton>
      </template>
      <p v-else class="my-4 text-center text-sm opacity-80">
        {{ t('components.panel.Emmosuce.ticket.empty') }}
      </p>
      <p class="mt-3 text-[11px] leading-snug opacity-65">
        {{ t('components.panel.Emmosuce.donate.hint') }}
      </p>
      <div class="mt-2 text-center">
        <UiButton size="sm" variant="outline" tone="neutral" @click="emit('choose')">
          {{ t('components.panel.Emmosuce.donate.choose') }}
        </UiButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ticket-wrap {
  filter: drop-shadow(0 1px 0 rgb(148 163 184 / 0.45));
}
.ticket {
  padding: 1rem 1rem 1.4rem;
  border-radius: 6px 6px 0 0;
  -webkit-mask: conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 12px 100%;
  mask: conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 12px 100%;
}
.sub {
  margin: 0.1rem 0 0.7rem;
  text-align: center;
  font-size: 0.75rem;
  opacity: 0.7;
}
.mono {
  font-family: ui-monospace, 'SFMono-Regular', Menlo, monospace;
}
ul.mono {
  list-style: none;
  margin: 0;
  padding: 0;
}
.line {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.3rem 0;
  font-size: 0.8rem;
  border-bottom: 1px dashed rgb(127 127 127 / 0.5);
}
.total {
  display: flex;
  justify-content: space-between;
  margin: 0.6rem 0 0.75rem;
  font-size: 1.1rem;
  font-weight: 900;
}
</style>
