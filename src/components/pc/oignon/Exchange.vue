<script setup lang="ts">
import type { SlipDeposit } from '~/stores/slipRoad'
import { slipListing } from '~/data/slipRoad'

/**
 * L'échange : plein écran, noir. Le Shlagémon est mis en caisse, cinq barreaux
 * tombent, la lumière saute, il disparaît. Rien n'est montré de cru : tout est
 * suggéré. L'échange est déjà enregistré quand cette animation commence.
 */
const props = defineProps<{
  listingId: string
  deposits: SlipDeposit[]
}>()
const emit = defineEmits<{ done: [] }>()

const { t } = useI18n()
const reducedMotion = useReducedMotion()
const score = inject<ReturnType<typeof useSlipRoadScore> | null>('slipScore', null)

const lines = ref<{ key: string, text: string, dim: boolean }[]>([])
const shown = ref(false)
const bars = ref(0)
const tagged = ref(false)
const sunk = ref(false)
const flick = ref(false)
const shake = ref(0)
const receipt = ref(false)

const slipListingIcon = computed(() => slipListing(props.listingId)?.icon ?? '')
const first = computed(() => props.deposits[0])
const seller = computed(() => t(`data.slipRoad.${props.listingId}.seller`))
const name = computed(() => first.value
  ? t(first.value.name)
  : '')
const timers: ReturnType<typeof setTimeout>[] = []

function say(key: string, params: Record<string, unknown> = {}, dim = false) {
  lines.value.push({
    key: `${lines.value.length}`,
    text: t(`components.pc.Oignon.exchange.${key}`, params),
    dim,
  })
}

onMounted(() => {
  score?.mode('exchange')
  const k = reducedMotion.value ? 0.5 : 1
  const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms * k))
  at(300, () => say('contact', { seller: seller.value }, true))
  at(1900, () => {
    say('bin')
    shown.value = true
  })
  at(4200, () => say('confused', { name: name.value }))
  for (let i = 0; i < 5; i++) {
    at(5200 + i * 500, () => {
      bars.value = i + 1
      shake.value++
      score?.clang()
    })
  }
  at(7600, () => {
    tagged.value = true
    say('closed', {}, true)
  })
  at(8800, () => {
    flick.value = true
    sunk.value = true
    score?.flatline()
  })
  at(10600, () => {
    say('over')
    say('reply', { seller: seller.value }, true)
    score?.lastBell()
  })
  at(12600, () => {
    receipt.value = true
  })
})
onBeforeUnmount(() => timers.forEach(clearTimeout))
</script>

<template>
  <div class="absolute inset-0 z-20 flex items-center justify-center overflow-hidden bg-black text-[#cfc8b8]" role="dialog" aria-modal="true" :aria-label="t('components.pc.Oignon.exchange.aria')">
    <div class="relative w-[min(520px,92%)] text-center">
      <div class="min-h-24 text-left text-xs text-[#b9b1a0] font-mono" aria-live="polite">
        <p v-for="l in lines" :key="l.key" class="slip-line m-0" :class="l.dim ? 'text-[#756e7d]' : ''">
          {{ l.text }}
        </p>
      </div>
      <div
        :key="reducedMotion ? 0 : shake"
        class="relative mx-auto my-4 h-48 w-48 overflow-hidden border-2 border-[#2a2530] bg-[#0d0b0f] transition-opacity duration-1000"
        :class="[shown ? 'opacity-100' : 'opacity-0', reducedMotion ? '' : 'slip-shake']"
        :style="{ '--n': shake }"
      >
        <div class="absolute inset-0 transition-opacity duration-[2000ms]" :class="sunk ? 'opacity-0' : 'opacity-70'" style="background: radial-gradient(circle at 50% 38%, #3a352c 0, transparent 62%)" />
        <ShlagemonImage
          v-if="first"
          :id="first.baseId"
          :alt="name"
          :shiny="first.shiny"
          class="absolute left-1/2 top-1/2 aspect-1 transition-all duration-[3000ms] max-w-32! -translate-x-1/2 -translate-y-1/2"
          :class="sunk ? 'opacity-0 brightness-0 scale-80' : 'grayscale brightness-85'"
        />
        <div class="absolute inset-0 flex justify-around" aria-hidden="true">
          <span v-for="i in 5" :key="i" class="block w-2 border-x border-x-[#3a3440] bg-[#05040a] transition-transform duration-200 ease-in" :class="bars >= i ? '' : '-translate-y-[105%]'" />
        </div>
        <span class="absolute right-0 top-5 bg-[#d8d1c0] px-2 py-1 text-[10px] text-[#221] font-bold tracking-wider font-mono transition-all duration-500" :class="tagged ? 'rotate-6 opacity-100' : 'translate-x-10 rotate-6 opacity-0'">{{ t('components.pc.Oignon.exchange.tag', { id: first?.id.replace('SR-', '') }) }}</span>
        <span class="absolute bottom-2 right-2 h-2 w-2 rounded-full" :class="tagged ? 'slip-led' : 'bg-[#561015]'" />
      </div>
      <div class="transition-opacity duration-[1600ms]" :class="receipt ? 'opacity-100' : 'pointer-events-none opacity-0'">
        <div class="flex items-center gap-3 border border-[#2a2530] p-2.5 text-left text-xs text-[#9a93a3]">
          <span :class="slipListingIcon" class="text-2xl" aria-hidden="true" />
          <div>
            <span class="text-[#cfc8b8]">{{ t(`data.slipRoad.${listingId}.title`) }}</span><br>
            {{ t('components.pc.Oignon.exchange.received') }}
          </div>
        </div>
        <button type="button" class="mt-3 border border-[#4a3f52] rounded-lg px-4 py-2 text-[#d9d2c3]" @click="emit('done')">
          {{ t('components.pc.Oignon.exchange.close') }}
        </button>
      </div>
    </div>
    <div class="pointer-events-none absolute inset-0" style="background: radial-gradient(circle, transparent 40%, #000 100%); opacity: 0.9" />
    <div v-if="flick && !reducedMotion" class="slip-flick pointer-events-none absolute inset-0 bg-black" />
  </div>
</template>

<style scoped>
.slip-line {
  animation: slip-in 0.4s both;
}
@keyframes slip-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
}
.slip-shake {
  animation: slip-shk 0.12s 6;
}
@keyframes slip-shk {
  25% {
    transform: translateX(-3px);
  }
  75% {
    transform: translateX(3px);
  }
}
.slip-led {
  animation: slip-led 1s steps(1) infinite;
}
@keyframes slip-led {
  0% {
    background: #561015;
  }
  50% {
    background: #e23a45;
  }
}
.slip-flick {
  animation: slip-flick 1.6s steps(1) 1 both;
}
@keyframes slip-flick {
  0% {
    opacity: 0;
  }
  10% {
    opacity: 0.8;
  }
  14% {
    opacity: 0;
  }
  30% {
    opacity: 0.6;
  }
  33% {
    opacity: 0;
  }
  55% {
    opacity: 0.9;
  }
  60% {
    opacity: 0.2;
  }
  62% {
    opacity: 0.95;
  }
  100% {
    opacity: 0;
  }
}
</style>
