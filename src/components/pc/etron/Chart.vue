<script setup lang="ts">
import type { EtronPoint } from '~/stores/etron'
import type { EtronPeriod, MarketEvent } from '~/utils/etronCoin'
import { ETRC_PERIODS } from '~/utils/etronCoin'

/**
 * Price chart of the Étron Coin: a line over a time axis, the player's
 * average price as a dashed line, markers for the news, and a crosshair that
 * reads the price at the pointer.
 */
const props = defineProps<{
  points: readonly EtronPoint[]
  period: EtronPeriod
  now: number
  /** Average buying price, 0 when the player holds nothing. */
  average: number
  markers: readonly MarketEvent[]
  selected?: MarketEvent | null
  height?: number
}>()
const emit = defineEmits<{ pick: [event: MarketEvent] }>()

const { t, locale } = useI18n()
const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root)

const W = computed(() => Math.max(240, width.value || 600))
const H = computed(() => props.height ?? 220)
const LEFT = 8
const RIGHT = 54
const TOP = 10
const BOTTOM = 24
const inner = computed(() => ({ w: W.value - LEFT - RIGHT, h: H.value - TOP - BOTTOM }))

const span = computed(() => ETRC_PERIODS[props.period].span)
const from = computed(() => props.now - span.value)

const range = computed(() => {
  const prices = props.points.map(p => p[1])
  if (props.average > 0)
    prices.push(props.average)
  let lo = Math.min(...prices)
  let hi = Math.max(...prices)
  const pad = (hi - lo) * 0.1 || 1
  lo -= pad
  hi += pad
  return { lo, hi }
})

const x = (time: number) => LEFT + ((time - from.value) / span.value) * inner.value.w
const y = (price: number) => TOP + (1 - (price - range.value.lo) / (range.value.hi - range.value.lo)) * inner.value.h

const rising = computed(() => (props.points.at(-1)?.[1] ?? 0) >= (props.points[0]?.[1] ?? 0))

const line = computed(() => props.points
  .map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`)
  .join(' '))
const area = computed(() => {
  const first = props.points[0]
  const last = props.points.at(-1)
  return first && last
    ? `${line.value} L${x(last[0]).toFixed(1)},${TOP + inner.value.h} L${x(first[0]).toFixed(1)},${TOP + inner.value.h} Z`
    : ''
})

const nf = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 2, minimumFractionDigits: 2 }))
const nf0 = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 0 }))

function label(time: number): string {
  const d = new Date(time)
  const short = props.period === 'h1' || props.period === 'h10'
  return short
    ? new Intl.DateTimeFormat(locale.value, { hour: '2-digit', minute: '2-digit' }).format(d)
    : props.period === 'd2'
      ? new Intl.DateTimeFormat(locale.value, { weekday: 'short', hour: '2-digit', minute: '2-digit' }).format(d)
      : new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short' }).format(d)
}

const yTicks = computed(() => [0, 1, 2, 3].map((k) => {
  const v = range.value.lo + (range.value.hi - range.value.lo) * k / 3
  return {
    y: y(v),
    text: nf0.value.format(v),
  }
}))
const xTicks = computed(() => [0, 1, 2, 3].map((k) => {
  const time = from.value + span.value * k / 3
  return {
    x: x(time),
    text: k === 3
      ? t('components.pc.etron.Chart.now')
      : label(time),
    anchor: k === 0
      ? 'start'
      : k === 3
        ? 'end'
        : 'middle',
  }
}))

const markerShapes = computed(() => props.markers.map((e) => {
  const cx = Math.min(x(Math.min(e.at, props.now)), LEFT + inner.value.w)
  const base = TOP + inner.value.h - 2
  return {
    event: e,
    cx,
    points: e.sign > 0
      ? `${cx - 5},${base} ${cx + 5},${base} ${cx},${base - 9}`
      : `${cx - 5},${base - 9} ${cx + 5},${base - 9} ${cx},${base}`,
  }
}))

const band = computed(() => {
  const e = props.selected
  if (!e)
    return null
  const a = Math.max(e.start, from.value)
  const b = Math.min(e.end, props.now)
  return b > a
    ? {
        x: x(a),
        w: x(b) - x(a),
        up: e.sign > 0,
      }
    : null
})

const hover = ref<{ px: number, point: EtronPoint, marker?: MarketEvent } | null>(null)
function move(event: PointerEvent) {
  const el = root.value?.querySelector('svg')
  if (!el || !props.points.length)
    return
  const rect = el.getBoundingClientRect()
  const px = (event.clientX - rect.left) * (W.value / rect.width)
  let best = props.points[0]!
  for (const p of props.points) {
    if (Math.abs(x(p[0]) - px) < Math.abs(x(best[0]) - px))
      best = p
  }
  const marker = markerShapes.value.find(m => Math.abs(m.cx - px) < 9)?.event
  hover.value = {
    px: x(best[0]),
    point: best,
    marker,
  }
}
const tip = computed(() => {
  const h = hover.value
  if (!h)
    return null
  const flip = h.px > W.value * 0.6
  return {
    style: {
      top: `${Math.max(4, y(h.point[1]) - 44)}px`,
      ...(flip
        ? { right: `${W.value - h.px + 12}px` }
        : { left: `${h.px + 12}px` }),
    },
  }
})
</script>

<template>
  <div ref="root" class="relative border border-gray-200 rounded-lg bg-white dark:border-gray-700 dark:bg-gray-900">
    <svg
      :viewBox="`0 0 ${W} ${H}`"
      :width="W"
      :height="H"
      class="block max-w-full touch-pan-y"
      role="img"
      :aria-label="t('components.pc.etron.Chart.label', { period: t(`components.pc.etron.periods.${period}`) })"
      @pointermove="move"
      @pointerdown="move"
      @pointerleave="hover = null"
    >
      <g class="text-gray-200 dark:text-gray-700">
        <line v-for="tick in yTicks" :key="tick.y" :x1="LEFT" :x2="LEFT + inner.w" :y1="tick.y" :y2="tick.y" stroke="currentColor" />
      </g>
      <text v-for="tick in yTicks" :key="`y${tick.y}`" :x="LEFT + inner.w + 6" :y="tick.y + 3" class="fill-gray-500 text-[10px] font-mono dark:fill-gray-400">
        {{ tick.text }}
      </text>
      <text v-for="tick in xTicks" :key="`x${tick.x}`" :x="tick.x" :y="H - 7" :text-anchor="tick.anchor" class="fill-gray-500 text-[10px] font-mono dark:fill-gray-400">
        {{ tick.text }}
      </text>
      <rect v-if="band" :x="band.x" :y="TOP" :width="band.w" :height="inner.h" :class="band.up ? 'fill-emerald-500' : 'fill-rose-500'" opacity="0.14" />
      <g :class="rising ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'">
        <defs>
          <linearGradient id="etrc-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stop-color="currentColor" stop-opacity="0.25" />
            <stop offset="1" stop-color="currentColor" stop-opacity="0" />
          </linearGradient>
        </defs>
        <path :d="area" fill="url(#etrc-fill)" />
        <path :d="line" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
        <template v-if="points.length">
          <circle :cx="x(points.at(-1)![0])" :cy="y(points.at(-1)![1])" r="3.5" fill="currentColor" />
          <rect :x="LEFT + inner.w + 1" :y="y(points.at(-1)![1]) - 8" width="52" height="16" rx="3" fill="currentColor" />
          <text :x="LEFT + inner.w + 5" :y="y(points.at(-1)![1]) + 3" class="fill-white text-[10px] font-semibold font-mono">{{ nf.format(points.at(-1)![1]) }}</text>
        </template>
      </g>
      <g v-if="average > 0" class="text-amber-600 dark:text-amber-400">
        <line :x1="LEFT" :x2="LEFT + inner.w" :y1="y(average)" :y2="y(average)" stroke="currentColor" stroke-width="1.3" stroke-dasharray="5 4" />
        <rect :x="LEFT + inner.w + 1" :y="y(average) - 8" width="52" height="16" rx="3" fill="currentColor" />
        <text :x="LEFT + inner.w + 5" :y="y(average) + 3" class="fill-white text-[10px] font-semibold font-mono dark:fill-gray-900">{{ nf.format(average) }}</text>
        <text :x="LEFT + 4" :y="y(average) - 5" class="fill-current text-[10px] font-mono">{{ t('components.pc.etron.Chart.average') }}</text>
      </g>
      <g>
        <polygon
          v-for="m in markerShapes"
          :key="m.event.at + m.event.key"
          :points="m.points"
          :class="m.event.sign > 0 ? 'fill-emerald-600 dark:fill-emerald-400' : 'fill-rose-600 dark:fill-rose-400'"
          :stroke="selected === m.event ? 'currentColor' : 'none'"
          stroke-width="1.5"
          class="cursor-pointer"
          @click="emit('pick', m.event)"
        />
      </g>
      <g v-if="hover" class="text-gray-500">
        <line :x1="hover.px" :x2="hover.px" :y1="TOP" :y2="TOP + inner.h" stroke="currentColor" stroke-dasharray="3 3" />
        <circle :cx="hover.px" :cy="y(hover.point[1])" r="4" class="fill-white dark:fill-gray-900" :stroke="rising ? '#059669' : '#e11d48'" stroke-width="2" />
      </g>
    </svg>
    <div v-if="hover && tip" class="pointer-events-none absolute z-10 max-w-60 rounded-md bg-gray-900 px-2 py-1 text-[11.5px] text-white leading-snug dark:bg-gray-100 dark:text-gray-900" :style="tip.style">
      <template v-if="hover.marker">
        <b>{{ hover.marker.sign > 0 ? '▲' : '▼' }}</b> {{ t(hover.marker.key) }}
      </template>
      <template v-else>
        <span class="opacity-80">{{ label(hover.point[0]) }}</span><br>
        <b class="font-mono">{{ nf.format(hover.point[1]) }}</b>
        <span v-if="average > 0" class="opacity-80"> ({{ t('components.pc.etron.Chart.vsAverage', { n: `${hover.point[1] >= average ? '+' : '−'}${Math.abs((hover.point[1] / average - 1) * 100).toFixed(1)}` }) }})</span>
      </template>
    </div>
  </div>
</template>
