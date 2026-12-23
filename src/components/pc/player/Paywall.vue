<script setup lang="ts">
import { SPLOT_DAILY_RATE, SPLOT_PROMO_PERCENT, splotFullPrice } from '~/utils/splotireichy'

/**
 * Splotireichy at first launch: one offer, then the terms of service (long,
 * and the "I agree" only lights up once the end is reached), then the first
 * payment. The daily 1 % is written on the offer itself: it is a gag the
 * player signs knowingly.
 */
const audio = useAudioStore()
const { t } = useI18n()
const sub = useSplotireichyStore()
const game = useGameStore()
const wild = useWildLevelStore()
const sfx = usePcSfx()

const step = ref<'offer' | 'terms'>('offer')
const reachedEnd = ref(false)
const agreed = ref(false)
const scroller = ref<HTMLElement | null>(null)

const { fmt } = useNumberFormat()
const price = computed(() => sub.price())
const fullPrice = computed(() => splotFullPrice(wild.highestWildLevel))
const missing = computed(() => Math.max(0, Math.ceil(price.value - game.shlagidolar)))
const articles = Array.from({ length: 16 }, (_, i) => i + 1)

function toTerms() {
  sfx.play('pcClick')
  step.value = 'terms'
}

function onScroll() {
  const el = scroller.value
  if (el && el.scrollTop + el.clientHeight >= el.scrollHeight - 8)
    reachedEnd.value = true
}

function pay() {
  if (!agreed.value || !sub.subscribe())
    return
  audio.playSynthSfx('shPay')
}
</script>

<template>
  <div class="absolute inset-0 z-40 flex flex-col bg-[#0e100f] text-[#f3f6f4]">
    <header class="flex items-center gap-2 px-3 py-2">
      <button
        v-if="step === 'terms'"
        type="button"
        class="h-9 w-9 flex shrink-0 items-center justify-center rounded-full bg-black/50 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#2be06a]"
        :aria-label="t('components.pc.Player.back')"
        @click="step = 'offer'"
      >
        <span class="i-carbon:chevron-left h-5 w-5" aria-hidden="true" />
      </button>
      <PcPlayerLogo :size="28" wordmark />
    </header>

    <!-- Offer -->
    <div v-if="step === 'offer'" class="min-h-0 flex flex-1 flex-col items-center overflow-y-auto px-4 pb-4 text-center">
      <p class="m-0 mt-2 rounded-full bg-[#2be06a] px-3 py-1 text-xs text-[#06140b] font-extrabold tracking-wide uppercase">
        {{ t('components.pc.player.Paywall.promo', { n: SPLOT_PROMO_PERCENT }) }}
      </p>
      <h1 class="m-0 mt-3 text-2xl font-extrabold leading-tight">
        {{ t('components.pc.player.Paywall.title') }}
      </h1>
      <p class="m-0 mt-1 text-sm text-[#9aa39d]">
        {{ t('components.pc.player.Paywall.subtitle') }}
      </p>

      <div class="mt-4 max-w-xs w-full rounded-2xl bg-[#181b19] p-4">
        <p class="m-0 text-sm text-[#9aa39d] line-through">
          {{ fullPrice }} $ {{ t('components.pc.player.Paywall.perDay') }}
        </p>
        <p class="m-0 text-4xl text-[#2be06a] font-extrabold tabular-nums">
          {{ fmt(price) }} $
          <span class="text-base text-[#f3f6f4] font-semibold">{{ t('components.pc.player.Paywall.perDay') }}</span>
        </p>
        <p class="m-0 mt-1 text-xs text-[#9aa39d]">
          {{ t('components.pc.player.Paywall.billing') }}
        </p>
        <ul class="m-0 mt-3 list-none p-0 text-left text-sm space-y-1.5">
          <li v-for="n in 4" :key="n" class="flex items-start gap-2">
            <span class="i-carbon:checkmark mt-0.5 h-4 w-4 shrink-0 text-[#2be06a]" aria-hidden="true" />
            {{ t(`components.pc.player.Paywall.perk${n}`) }}
          </li>
        </ul>
      </div>

      <button
        type="button"
        class="mt-4 max-w-xs min-h-12 w-full rounded-full bg-[#2be06a] px-4 text-[#06140b] font-extrabold hover:bg-[#53eb86] focus-visible:outline-2 focus-visible:outline-white"
        @click="toTerms"
      >
        {{ t('components.pc.player.Paywall.subscribe') }}
      </button>
      <p class="m-0 mt-3 max-w-xs text-xs text-[#9aa39d]">
        {{ t('components.pc.player.Paywall.fine', { pct: SPLOT_DAILY_RATE * 100 }) }}
      </p>
    </div>

    <!-- Terms -->
    <template v-else>
      <div ref="scroller" class="min-h-0 flex-1 overflow-y-auto px-4 pb-3" tabindex="0" :aria-label="t('components.pc.player.Paywall.termsTitle')" @scroll.passive="onScroll">
        <h1 class="m-0 pb-1 pt-1 text-xl font-extrabold">
          {{ t('components.pc.player.Paywall.termsTitle') }}
        </h1>
        <p class="m-0 pb-3 text-xs text-[#9aa39d]">
          {{ t('components.pc.player.Paywall.termsIntro') }}
        </p>
        <section v-for="n in articles" :key="n" class="pb-3">
          <h2 class="m-0 text-sm font-bold">
            {{ t(`components.pc.player.Paywall.terms.a${n}.title`) }}
          </h2>
          <p class="m-0 mt-1 text-xs text-[#cfd6d1] leading-relaxed">
            {{ t(`components.pc.player.Paywall.terms.a${n}.body`) }}
          </p>
        </section>
        <p class="m-0 pb-1 text-xs text-[#9aa39d] italic">
          {{ t('components.pc.player.Paywall.termsEnd') }}
        </p>
      </div>
      <footer class="border-t border-white/10 px-4 py-3">
        <label class="mb-2 flex items-start gap-2 text-xs" :class="reachedEnd ? 'text-[#f3f6f4]' : 'text-[#6b736d]'">
          <input v-model="agreed" type="checkbox" class="mt-0.5 h-4 w-4 accent-[#2be06a]" :disabled="!reachedEnd">
          <span>{{ reachedEnd ? t('components.pc.player.Paywall.agree') : t('components.pc.player.Paywall.scrollFirst') }}</span>
        </label>
        <button
          type="button"
          class="min-h-12 w-full rounded-full bg-[#2be06a] px-4 text-[#06140b] font-extrabold hover:bg-[#53eb86] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-white"
          :disabled="!agreed || missing > 0"
          @click="pay"
        >
          {{ t('components.pc.player.Paywall.pay', { price: fmt(price) }) }}
        </button>
        <p v-if="missing > 0" class="m-0 mt-2 text-center text-xs text-[#ff8a8a]" role="status">
          {{ t('components.pc.player.Paywall.tooPoor', { missing: fmt(missing) }) }}
        </p>
      </footer>
    </template>
  </div>
</template>
