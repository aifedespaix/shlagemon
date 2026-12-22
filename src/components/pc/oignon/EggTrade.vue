<script setup lang="ts">
import { priceEggs, slipListing } from '~/data/slipRoad'
import { eggIds } from '~/stores/eggBox'

/**
 * Achat payé en œufs : bon de remise, case des conditions et bouton à
 * maintenir. Les œufs partent par type, les plus nombreux d'abord, le psy en dernier.
 */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ back: [], terms: [], done: [] }>()

const audio = useAudioStore()
const { t } = useI18n()
const slip = useSlipRoadStore()
const score = inject<ReturnType<typeof useSlipRoadScore> | null>('slipScore', null)

const listing = computed(() => slipListing(props.id)!)
const need = computed(() => priceEggs[listing.value.rule] ?? 0)
const ack = ref(false)
const error = ref('')
const done = ref(false)
const counts = computed(() => slip.eggCounts())

onMounted(() => score?.mode('confirm'))

function onProgress(p: number) {
  score?.pulse(60 + p * 70)
}

function hold() {
  const result = slip.tradeEggs(props.id)
  if (!result.ok) {
    error.value = t(`components.pc.Oignon.tradeError.${result.reason}`)
    score?.pulse(60)
    return
  }
  audio.playSynthSfx('slDeal')
  done.value = true
  score?.mode('after')
}
</script>

<template>
  <div v-if="listing">
    <template v-if="!done">
      <button type="button" class="mb-3 text-xs text-[#c9a0a4] underline" @click="emit('back')">
        ← {{ t(`data.slipRoad.${id}.title`) }}
      </button>
      <div class="relative max-w-xl rounded bg-[#d8d1c0] px-4 py-4 text-xs text-[#241f1a] font-mono">
        <h3 class="m-0 mb-2 text-xs tracking-widest">
          {{ t('components.pc.Oignon.eggs.slip', { n: slip.nextNumber }) }}
        </h3>
        <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
          <div>
            <span class="i-game-icons:egg-eye text-5xl" aria-hidden="true" />
            <div>{{ t('components.pc.Oignon.eggs.count', { n: need }, need) }}</div>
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
          {{ t('components.pc.Oignon.eggs.terms') }}
        </p>
        <hr class="my-2.5 border-0 border-t border-[#6b6254] border-dashed">
        {{ t('components.pc.Oignon.confirm.signed') }}
      </div>
      <p class="mx-0 mb-0 mt-3 max-w-xl text-xs text-[#8d8696]">
        {{ t('components.pc.Oignon.eggs.stock', { n: slip.eggTotal }) }}
        <span v-for="e in eggIds" :key="e" class="ml-2 whitespace-nowrap">{{ t(`components.pc.Oignon.eggs.type.${e}`) }} {{ counts[e] }}</span>
      </p>
      <div class="mt-3 max-w-xl flex flex-col gap-3">
        <label class="flex items-start gap-2 text-sm">
          <input v-model="ack" type="checkbox" class="mt-1">
          <span>{{ t('components.pc.Oignon.eggs.ack') }} <button type="button" class="text-[#c9a0a4] underline" @click="emit('terms')">{{ t('components.pc.Oignon.confirm.reread') }}</button></span>
        </label>
        <PcOignonHoldButton :duration="1500" :disabled="!ack || slip.eggTotal < need" @progress="onProgress" @done="hold">
          {{ t('components.pc.Oignon.confirm.hold') }}
        </PcOignonHoldButton>
        <p v-if="error" class="m-0 text-xs text-[#e08088]" role="alert">
          {{ error }}
        </p>
        <button type="button" class="border border-[#4a3f52] rounded-lg px-4 py-2 text-[#d9d2c3]" @click="emit('back')">
          {{ t('components.pc.Oignon.confirm.cancel') }}
        </button>
      </div>
    </template>
    <div v-else class="max-w-xl border border-[#2b2530] rounded-lg bg-[#141116] p-4">
      <h2 class="m-0 text-base tracking-wide uppercase">
        {{ t('components.pc.Oignon.eggs.doneTitle') }}
      </h2>
      <p class="mb-3 mt-2 text-sm text-[#9a93a3]">
        {{ t('components.pc.Oignon.eggs.doneText', { item: t(`data.slipRoad.${id}.title`) }) }}
      </p>
      <button type="button" class="border border-[#b3262e] rounded-lg bg-[#b3262e] px-4 py-2 text-white font-bold" @click="emit('done')">
        {{ t('components.pc.Oignon.eggs.back') }}
      </button>
    </div>
  </div>
</template>
