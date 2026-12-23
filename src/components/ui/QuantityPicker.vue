<script setup lang="ts">
import { formatCompact } from '~/utils/formatCompact'

/**
 * Generic quantity picker shared by the shop, the exchange and the casino.
 * Free typing stays possible, but everything is reachable without the keyboard:
 * symmetric − / + steppers (hold to repeat, faster the longer), a slider over
 * [min, max], and a grid of ± chips (one column per power of ten, + over −)
 * closed by Max / Min. Tens and hundreds stay there however rich the player is.
 * `steps` overrides the smart sizes. The value is always clamped to [min, max].
 */
const props = withDefaults(defineProps<{
  modelValue: number
  min?: number
  max: number
  /** Chip sizes (each shown as −n / +n); defaults to smart powers of ten. */
  steps?: number[]
  inputId?: string
}>(), { min: 0 })

const emit = defineEmits<{ (e: 'update:modelValue', value: number): void }>()
const { t, locale } = useI18n()
const nf = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 0 }))

const hi = computed(() => Math.max(props.min, Math.floor(props.max)))
function clamp(n: number) {
  return Math.min(Math.max(Math.floor(Number.isFinite(n)
    ? n
    : props.min), props.min), hi.value)
}

/**
 * Powers of ten up to half the reachable range. At most five columns: the two
 * small ones (fine aiming) and the three largest (big jumps).
 */
const chipSteps = computed(() => {
  if (props.steps)
    return props.steps
  const range = hi.value - props.min
  const out: number[] = []
  for (let s = 10; s <= range / 2; s *= 10)
    out.push(s)
  return out.length > 5
    ? [
        ...out.slice(0, 2),
        ...out.slice(-3),
      ]
    : out
})
/** Short chip labels ("10 k", "1 M") so five columns fit on a phone. */
const compact = computed(() => new Intl.NumberFormat(locale.value, { notation: 'compact' }))

const text = ref(String(clamp(props.modelValue)))
const focused = ref(false)
/** Shortened while at rest, exact digits while the player types. */
const shown = computed(() => focused.value
  ? text.value
  : formatCompact(Number(text.value), locale.value))
watch(() => props.modelValue, (v) => {
  if (!focused.value)
    text.value = String(v)
})
// The bound moved (money spent, other item): keep the value reachable.
watch(hi, () => {
  const v = clamp(props.modelValue)
  if (v !== props.modelValue)
    commit(v)
  else if (!focused.value)
    text.value = String(v)
})

function commit(n: number) {
  const v = clamp(n)
  text.value = String(v)
  if (v !== props.modelValue)
    emit('update:modelValue', v)
}
function add(k: number) {
  commit(props.modelValue + k)
}
/** From the floor, "+100" means 100, not 101. */
function addChip(k: number) {
  if (k > 0 && props.modelValue <= 1)
    commit(k)
  else
    add(k)
}
function onInput(e: Event) {
  const el = e.target as HTMLInputElement
  const digits = el.value.replace(/\D/g, '')
  text.value = digits
  if (digits !== '') {
    const v = clamp(Number(digits))
    if (v !== props.modelValue)
      emit('update:modelValue', v)
  }
}
async function onFocus(e: Event) {
  const el = e.target as HTMLInputElement
  focused.value = true
  // Select once the exact digits have replaced the short form.
  await nextTick()
  el.select()
}
function onBlur() {
  focused.value = false
  text.value = String(props.modelValue)
}
const slider = computed({
  get: () => props.modelValue,
  set: (v: number) => commit(Number(v)),
})

// Hold-to-repeat on − / +: first tick right away, then accelerating.
let timer: ReturnType<typeof setTimeout> | undefined
function stopHold() {
  clearTimeout(timer)
  timer = undefined
}
function startHold(dir: 1 | -1) {
  add(dir)
  let ticks = 0
  const loop = () => {
    ticks++
    const k = ticks > 30
      ? 100
      : ticks > 15
        ? 10
        : 1
    add(dir * k)
    timer = setTimeout(loop, ticks > 15
      ? 60
      : 110)
  }
  timer = setTimeout(loop, 400)
}
function endHold() {
  stopHold()
}
function onKey(dir: 1 | -1, e: KeyboardEvent) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    add(dir)
  }
}
onBeforeUnmount(stopHold)

const step = 'size-11 md:size-9 shrink-0 flex items-center justify-center border border-gray-200 rounded-md text-xl font-semibold leading-none select-none touch-manipulation transition-colors dark:border-gray-700 disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-gray-800 focus-visible:outline-2 focus-visible:outline-blue-500'
const chip = 'min-h-10 md:min-h-8 min-w-0 border border-gray-200 rounded-md px-1 text-[13px] font-semibold font-mono tabular-nums select-none touch-manipulation transition-colors dark:border-gray-700 disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-gray-800 focus-visible:outline-2 focus-visible:outline-blue-500'
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center gap-1.5">
      <button
        type="button"
        :class="step"
        :aria-label="t('components.ui.QuantityPicker.less')"
        :disabled="modelValue <= min"
        @pointerdown.prevent="startHold(-1)"
        @pointerup="endHold"
        @pointerleave="stopHold"
        @pointercancel="stopHold"
        @keydown="onKey(-1, $event)"
      >
        −
      </button>
      <input
        :id="inputId"
        :value="shown"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        class="[min-width:0] min-h-11 flex-1 border border-gray-200 rounded-md bg-transparent px-3 text-center text-lg font-bold font-mono tabular-nums md:min-h-9 dark:border-gray-700 focus-visible:outline-2 focus-visible:outline-blue-500"
        @focus="onFocus"
        @blur="onBlur"
        @input="onInput"
      >
      <button
        type="button"
        :class="step"
        :aria-label="t('components.ui.QuantityPicker.more')"
        :disabled="modelValue >= hi"
        @pointerdown.prevent="startHold(1)"
        @pointerup="endHold"
        @pointerleave="stopHold"
        @pointercancel="stopHold"
        @keydown="onKey(1, $event)"
      >
        +
      </button>
    </div>
    <UiRange
      v-model="slider"
      :min="min"
      :max="hi"
      :step="1"
      bubble
      :format="v => formatCompact(v, locale)"
      :disabled="hi <= min"
      :aria-label="t('components.ui.QuantityPicker.slider')"
    />
    <div
      v-if="chipSteps.length || hi > min"
      class="grid gap-1.5"
      :style="{ gridTemplateColumns: `repeat(${chipSteps.length + 1}, minmax(0, 1fr))` }"
    >
      <button
        v-for="s in chipSteps"
        :key="`p${s}`"
        type="button"
        :class="chip"
        :disabled="modelValue >= hi"
        :aria-label="t('components.ui.QuantityPicker.increase', { n: nf.format(s) })"
        @click="addChip(s)"
      >
        +{{ compact.format(s) }}
      </button>
      <button type="button" class="border-teal-600 text-teal-700 dark:text-teal-300" :class="chip" :disabled="modelValue >= hi" @click="commit(hi)">
        {{ t('components.ui.QuantityPicker.max') }}
      </button>
      <template v-if="chipSteps.length">
        <button
          v-for="s in chipSteps"
          :key="`m${s}`"
          type="button"
          :class="chip"
          :disabled="modelValue <= min"
          :aria-label="t('components.ui.QuantityPicker.decrease', { n: nf.format(s) })"
          @click="addChip(-s)"
        >
          −{{ compact.format(s) }}
        </button>
        <button type="button" :class="chip" :disabled="modelValue <= min" @click="commit(min)">
          {{ t('components.ui.QuantityPicker.min') }}
        </button>
      </template>
    </div>
  </div>
</template>
