<script setup lang="ts">
import type { SlipDeposit } from '~/stores/slipRoad'
import { priceCount, slipListing } from '~/data/slipRoad'
import { hasShiny } from '~/utils/shiny'
import { normalizeName } from '~/utils/slipRoad'

/**
 * Choix du ou des Shlagémons à déposer, puis bon de remise : case des
 * conditions, bouton à maintenir, et pour les cas graves recopier le nom.
 */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{
  back: []
  terms: []
  traded: [deposits: SlipDeposit[]]
}>()

const audio = useAudioStore()
const { t } = useI18n()
const dex = useShlagedexStore()
const slip = useSlipRoadStore()
const score = inject<ReturnType<typeof useSlipRoadScore> | null>('slipScore', null)

const listing = computed(() => slipListing(props.id)!)
const count = computed(() => priceCount[listing.value.rule])
const step = ref<'pick' | 'confirm'>('pick')
const picked = ref<string[]>([])
const ack = ref(false)
const typed = ref('')
const error = ref('')

const mons = computed(() => [...dex.shlagemons].sort((a, b) => b.lvl - a.lvl))
const chosen = computed(() => picked.value.map(id => dex.shlagemons.find(m => m.id === id)).filter((m): m is NonNullable<typeof m> => !!m))
const strong = computed(() => slip.strongConfirm(listing.value, chosen.value))
const expected = computed(() => chosen.value.map(m => t(m.base.name)).join(', '))
const hasMain = computed(() => chosen.value.some(m => m.id === dex.activeShlagemon?.id))
const typedOk = computed(() => !strong.value || normalizeName(typed.value) === normalizeName(expected.value))
const canHold = computed(() => ack.value && typedOk.value)

function reason(m: (typeof mons.value)[number]) {
  return slip.reasonFor(listing.value, m)
}

function toggle(id: string) {
  const i = picked.value.indexOf(id)
  if (i >= 0)
    picked.value.splice(i, 1)
  else if (count.value === 1)
    picked.value = [id]
  else if (picked.value.length < count.value)
    picked.value.push(id)
}

function toConfirm() {
  ack.value = false
  typed.value = ''
  error.value = ''
  step.value = 'confirm'
  score?.mode('confirm')
}

function backToPick() {
  step.value = 'pick'
  score?.mode('browse')
}

function onProgress(p: number) {
  score?.pulse(60 + p * 70)
}

function done() {
  const result = slip.trade(props.id, picked.value)
  if (!result.ok) {
    error.value = t(`components.pc.Oignon.tradeError.${result.reason}`)
    score?.pulse(60)
    return
  }
  audio.playSynthSfx('slDeal')
  emit('traded', result.deposits)
}
</script>

<template>
  <div v-if="listing">
    <template v-if="step === 'pick'">
      <button type="button" class="mb-3 text-xs text-[#c9a0a4] underline" @click="emit('back')">
        ← {{ t(`data.slipRoad.${id}.title`) }}
      </button>
      <h2 class="m-0 text-base tracking-wide uppercase">
        {{ t('components.pc.Oignon.pick.title', { n: count }, count) }}
      </h2>
      <p class="mb-3 mt-1 text-xs text-[#8d8696]">
        {{ t(`components.pc.Oignon.rule.${listing.rule}`) }}. {{ t('components.pc.Oignon.pick.careful') }}
      </p>
      <ul class="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2.5">
        <li v-for="m in mons" :key="m.id" class="min-w-0">
          <button
            type="button"
            class="relative w-full border rounded-lg bg-[#141116] p-2 text-center text-[#d9d2c3] disabled:cursor-not-allowed disabled:opacity-40"
            :class="picked.includes(m.id) ? 'border-[#b3262e] ring-1 ring-[#b3262e]' : 'border-[#2b2530] hover:border-[#6a5a74]'"
            :disabled="!!reason(m)"
            :aria-pressed="picked.includes(m.id)"
            @click="toggle(m.id)"
          >
            <span v-if="m.id === dex.activeShlagemon?.id" class="absolute left-1.5 top-1.5 border border-[#6d5a25] rounded px-1 text-[10px] text-[#c9922e]">{{ t('components.pc.Oignon.badge.main') }}</span>
            <span v-else-if="hasShiny(m)" class="absolute left-1.5 top-1.5 border border-[#6d5a25] rounded px-1 text-[10px] text-[#c9922e]">{{ t('components.pc.Oignon.badge.shiny') }}</span>
            <ShlagemonImage :id="m.base.id" :alt="t(m.base.name)" :shiny="m.isShiny" :ultra="m.isUltra" class="mx-auto aspect-1 max-w-20!" />
            <span class="block truncate text-sm font-semibold">{{ t(m.base.name) }}</span>
            <span class="block text-[11px] text-[#8d8696]">{{ t('components.pc.Oignon.stats', { lvl: m.lvl, rar: m.rarity, atk: m.attack }) }}</span>
            <span v-if="reason(m)" class="block text-[10px] text-[#c98d92]">{{ t(`components.pc.Oignon.reason.${reason(m)}`) }}</span>
          </button>
        </li>
      </ul>
      <div class="mt-4 flex items-center gap-3">
        <button type="button" class="border border-[#b3262e] rounded-lg bg-[#b3262e] px-4 py-2 text-white font-bold disabled:cursor-not-allowed disabled:opacity-40" :disabled="picked.length !== count" @click="toConfirm">
          {{ t('components.pc.Oignon.pick.next', { n: picked.length, total: count }) }}
        </button>
      </div>
    </template>

    <template v-else>
      <button type="button" class="mb-3 text-xs text-[#c9a0a4] underline" @click="backToPick">
        ← {{ t('components.pc.Oignon.confirm.change') }}
      </button>
      <div class="relative max-w-xl rounded bg-[#d8d1c0] px-4 py-4 text-xs text-[#241f1a] font-mono">
        <h3 class="m-0 mb-2 text-xs tracking-widest">
          {{ t('components.pc.Oignon.confirm.slip', { n: slip.nextNumber }) }}
        </h3>
        <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
          <div>
            <div class="flex justify-center">
              <ShlagemonImage v-for="m in chosen" :id="m.base.id" :key="m.id" :alt="t(m.base.name)" :shiny="m.isShiny" :ultra="m.isUltra" class="aspect-1 grayscale-60 max-w-16!" />
            </div>
            {{ expected }}
          </div>
          <span class="text-xl">→</span>
          <div>
            <span :class="listing.icon" class="text-5xl" aria-hidden="true" />
            <div>{{ t(`data.slipRoad.${id}.title`) }}</div>
            <small>{{ t(`data.slipRoad.${id}.seller`) }}</small>
          </div>
        </div>
        <hr class="my-2.5 border-0 border-t border-[#6b6254] border-dashed">
        <p class="m-0 leading-relaxed">
          {{ t('components.pc.Oignon.confirm.terms') }}
        </p>
        <hr class="my-2.5 border-0 border-t border-[#6b6254] border-dashed">
        <p v-if="hasMain" class="m-0">
          {{ t('components.pc.Oignon.confirm.mainLine') }}
        </p>
        {{ t('components.pc.Oignon.confirm.signed') }}
      </div>
      <p v-if="strong" class="mx-0 my-3 max-w-xl border-l-3 border-[#b3262e] bg-[#1b1114] px-3 py-1.5 text-xs">
        <b>{{ hasMain ? t('components.pc.Oignon.confirm.warnMain') : t('components.pc.Oignon.confirm.warnBest') }}</b>
        {{ t('components.pc.Oignon.confirm.warnTail') }}
      </p>
      <div class="mt-3 max-w-xl flex flex-col gap-3">
        <label class="flex items-start gap-2 text-sm">
          <input v-model="ack" type="checkbox" class="mt-1">
          <span>{{ t('components.pc.Oignon.confirm.ack') }} <button type="button" class="text-[#c9a0a4] underline" @click="emit('terms')">{{ t('components.pc.Oignon.confirm.reread') }}</button></span>
        </label>
        <div v-if="strong">
          <div class="mb-1 text-xs text-[#9a93a3]">
            {{ t('components.pc.Oignon.confirm.typeName') }} <b class="text-[#d9d2c3] font-mono">{{ expected.toUpperCase() }}</b>
          </div>
          <input v-model="typed" class="w-full border border-[#2b2530] rounded-md bg-[#0c0a0d] px-2.5 py-2 text-[#d9d2c3] font-mono" autocomplete="off" autocapitalize="off" spellcheck="false" :aria-label="t('components.pc.Oignon.confirm.typeName')">
        </div>
        <PcOignonHoldButton :duration="strong ? 3000 : 1500" :disabled="!canHold" @progress="onProgress" @done="done">
          {{ strong ? t('components.pc.Oignon.confirm.holdStrong') : t('components.pc.Oignon.confirm.hold') }}
        </PcOignonHoldButton>
        <p v-if="error" class="m-0 text-xs text-[#e08088]" role="alert">
          {{ error }}
        </p>
        <button type="button" class="border border-[#4a3f52] rounded-lg px-4 py-2 text-[#d9d2c3]" @click="emit('back')">
          {{ t('components.pc.Oignon.confirm.cancel') }}
        </button>
      </div>
    </template>
  </div>
</template>
