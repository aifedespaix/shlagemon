<script setup lang="ts">
import { SPLOT_DAILY_RATE, SPLOT_MAX_NAME_LENGTH } from '~/utils/splotireichy'

/**
 * Splotireichy profile: a name that can be changed, the Premium perks, the
 * list of debits, and the "Unsubscribe" button that never works.
 */
defineEmits<{ close: [] }>()
const { t, locale } = useI18n()
const { fmt } = useNumberFormat()
const sub = useSplotireichyStore()
const player = usePlayerStore()
const game = useGameStore()
const sfx = usePcSfx()

const draft = ref(sub.name || player.pseudo)
const error = ref(false)
const loading = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

const displayName = computed(() => sub.name || player.pseudo || t('components.pc.player.Profile.anonymous'))
const history = computed(() => [...sub.ledger].reverse())
const tanks = computed(() => Math.floor(sub.totalPaid / 40))
const dateFormat = computed(() => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short' }))

function dayLabel(key: string) {
  const [y, m, d] = key.split('-').map(Number)
  return dateFormat.value.format(new Date(y, m - 1, d))
}

function save() {
  sub.rename(draft.value)
  draft.value = sub.name || player.pseudo
  sfx.play('gTap')
}

function unsubscribe() {
  if (loading.value)
    return
  sfx.play('pcClick')
  error.value = false
  loading.value = true
  clearTimeout(timer)
  timer = setTimeout(() => {
    sub.tryUnsubscribe()
    loading.value = false
    error.value = true
    sfx.play('pcClose')
  }, 1400)
}

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="absolute inset-0 z-30 flex flex-col bg-[#0e100f] text-[#f3f6f4]">
    <header class="flex items-center gap-2 px-3 py-2">
      <button type="button" class="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-black/50 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#2be06a]" :aria-label="t('components.pc.Player.back')" @click="$emit('close')">
        <span class="i-carbon:chevron-left h-5 w-5" aria-hidden="true" />
      </button>
      <h1 class="m-0 text-lg font-extrabold">
        {{ t('components.pc.player.Profile.title') }}
      </h1>
    </header>

    <div class="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
      <section class="flex items-center gap-3 pb-3">
        <PcPlayerCover seed="profile" icon="i-carbon:user-avatar-filled" :size="72" round />
        <div class="min-w-0">
          <p class="m-0 truncate text-lg font-extrabold">
            {{ displayName }}
          </p>
          <p class="m-0 inline-block rounded-full bg-[#2be06a] px-2 py-0.5 text-[10px] text-[#06140b] font-extrabold tracking-wide uppercase">
            {{ t('components.pc.player.Profile.badge') }}
          </p>
        </div>
      </section>

      <form class="mb-4 flex items-end gap-2" @submit.prevent="save">
        <label class="min-w-0 flex-1 text-xs text-[#9aa39d]">
          {{ t('components.pc.player.Profile.nameLabel') }}
          <input v-model="draft" type="text" :maxlength="SPLOT_MAX_NAME_LENGTH" class="mt-1 min-h-11 w-full rounded-lg bg-[#232724] px-3 text-sm text-[#f3f6f4] outline-none focus-visible:outline-2 focus-visible:outline-[#2be06a]">
        </label>
        <button type="submit" class="min-h-11 rounded-full bg-[#f3f6f4] px-4 text-sm text-[#0e100f] font-bold hover:scale-105">
          {{ t('components.pc.player.Profile.save') }}
        </button>
      </form>

      <section class="mb-4 rounded-xl bg-[#181b19] p-3">
        <h2 class="m-0 text-sm font-bold">
          {{ t('components.pc.player.Profile.planTitle') }}
        </h2>
        <p class="m-0 mt-1 text-xs text-[#cfd6d1]">
          {{ t('components.pc.player.Profile.planBody', { pct: SPLOT_DAILY_RATE * 100 }) }}
        </p>
        <dl class="grid grid-cols-3 m-0 mt-3 gap-2 text-center">
          <div>
            <dd class="m-0 text-lg text-[#2be06a] font-extrabold tabular-nums">
              {{ sub.daysCharged }}
            </dd>
            <dt class="text-[10px] text-[#9aa39d]">
              {{ t('components.pc.player.Profile.days') }}
            </dt>
          </div>
          <div>
            <dd class="m-0 text-lg text-[#2be06a] font-extrabold tabular-nums">
              {{ fmt(sub.totalPaid) }} $
            </dd>
            <dt class="text-[10px] text-[#9aa39d]">
              {{ t('components.pc.player.Profile.paid') }}
            </dt>
          </div>
          <div>
            <dd class="m-0 text-lg text-[#2be06a] font-extrabold tabular-nums">
              {{ tanks }}
            </dd>
            <dt class="text-[10px] text-[#9aa39d]">
              {{ t('components.pc.player.Profile.tanks') }}
            </dt>
          </div>
        </dl>
        <p class="m-0 mt-2 text-xs text-[#9aa39d]">
          {{ t('components.pc.player.Profile.next', { n: fmt(Math.max(1, Math.floor(game.shlagidolar * SPLOT_DAILY_RATE))) }) }}
        </p>
      </section>

      <section class="mb-4">
        <h2 class="m-0 pb-1 text-sm font-bold">
          {{ t('components.pc.player.Profile.perksTitle') }}
        </h2>
        <ul class="m-0 list-none p-0 text-xs text-[#cfd6d1] space-y-1">
          <li v-for="n in 4" :key="n" class="flex items-start gap-2">
            <span class="i-carbon:star-filled mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2be06a]" aria-hidden="true" />
            {{ t(`components.pc.player.Profile.perk${n}`) }}
          </li>
        </ul>
      </section>

      <section class="mb-4">
        <h2 class="m-0 pb-1 text-sm font-bold">
          {{ t('components.pc.player.Profile.historyTitle') }}
        </h2>
        <ul class="m-0 list-none p-0">
          <li v-for="(e, i) in history" :key="`${e.day}-${i}`" class="flex items-center justify-between border-b border-white/5 py-1.5 text-xs">
            <span class="text-[#9aa39d]">{{ dayLabel(e.day) }}</span>
            <span class="min-w-0 flex-1 truncate px-2">{{ t(`components.pc.player.Profile.kind.${e.kind}`) }}</span>
            <span class="text-[#ff8a8a] tabular-nums">-{{ fmt(e.amount) }} $</span>
          </li>
        </ul>
      </section>

      <section class="border border-white/10 rounded-xl p-3">
        <button type="button" class="min-h-11 w-full border border-white/30 rounded-full px-4 text-sm font-bold hover:bg-white/10 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-[#2be06a]" :disabled="loading" @click="unsubscribe">
          {{ loading ? t('components.pc.player.Profile.unsubscribing') : t('components.pc.player.Profile.unsubscribe') }}
        </button>
        <p v-if="error" class="m-0 mt-2 text-center text-sm text-[#ff8a8a] font-bold" role="alert">
          {{ t('components.pc.player.Profile.serverError') }}
        </p>
        <p v-if="error" class="m-0 mt-1 text-center text-[11px] text-[#9aa39d]">
          {{ t('components.pc.player.Profile.errorCode', { n: sub.unsubscribeAttempts }) }}
        </p>
      </section>
    </div>
  </div>
</template>
