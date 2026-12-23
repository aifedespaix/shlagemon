<script setup lang="ts">
/** Courbe d'une seule série, avec la valeur de chaque point au survol ou au toucher. */
const props = defineProps<{ points: { value: number, tip: string }[], axis: string[] }>()
const { t } = useI18n()

const W = 300
const H = 100

const path = computed(() => {
  const values = props.points.map(p => p.value)
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min || 1
  return values.map((v, i) => {
    const x = (i / Math.max(1, values.length - 1)) * W
    const y = H - 6 - ((v - min) / span) * (H - 12)
    return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
  }).join('')
})
</script>

<template>
  <p v-if="props.points.length < 2" class="text-xs opacity-60">
    {{ t('components.stats.Modal.soon') }}
  </p>
  <div v-else>
    <div class="relative h-28">
      <svg class="absolute inset-0 h-full w-full" :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none" aria-hidden="true">
        <path :d="`M0 ${H / 2}H${W}M0 ${H}H${W}`" fill="none" class="stroke-gray-500/25" vector-effect="non-scaling-stroke" />
        <path :d="`${path}L${W} ${H}L0 ${H}Z`" class="fill-brand-500/15" />
        <path :d="path" fill="none" class="stroke-brand-500" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
      </svg>
      <div class="absolute inset-0 flex">
        <span v-for="(point, i) in props.points" :key="i" v-tooltip="point.tip" class="h-full flex-1 hover:bg-gray-500/15" />
      </div>
    </div>
    <div class="mt-1 flex justify-between text-[11px] opacity-60">
      <span v-for="label in props.axis" :key="label">{{ label }}</span>
    </div>
  </div>
</template>
