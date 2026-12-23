<script setup lang="ts">
/** Anneau de répartition : au plus cinq parts, le reste replié dans « Autres ». */
const props = defineProps<{ parts: { label: string, value: number }[], center: string }>()
const { t } = useI18n()

const R = 46
const LENGTH = 2 * Math.PI * R

const slices = computed(() => {
  const sorted = props.parts.filter(p => p.value > 0).sort((a, b) => b.value - a.value)
  const list = sorted.length > 5
    ? [
        ...sorted.slice(0, 4),
        {
          label: t('components.stats.Modal.others'),
          value: sorted.slice(4).reduce((s, p) => s + p.value, 0),
        },
      ]
    : sorted
  const total = list.reduce((s, p) => s + p.value, 0)
  let offset = 0
  return list.map((part, i) => {
    const size = (part.value / total) * LENGTH
    const slice = {
      ...part,
      color: `var(--c${i + 1})`,
      percent: Math.round((part.value / total) * 100),
      // Deux pixels de fond entre deux parts.
      dash: `${Math.max(0.5, size - (list.length > 1
        ? 2
        : 0))} ${LENGTH}`,
      offset: -offset,
    }
    offset += size
    return slice
  })
})
</script>

<template>
  <p v-if="!slices.length" class="text-xs opacity-60">
    {{ t('components.stats.Modal.empty') }}
  </p>
  <div v-else class="flex items-center gap-3">
    <svg viewBox="0 0 116 116" class="h-28 w-28 shrink-0" role="img" :aria-label="slices.map(s => `${s.label} ${s.percent} %`).join(', ')">
      <circle
        v-for="slice in slices"
        :key="slice.label"
        cx="58"
        cy="58"
        :r="R"
        fill="none"
        stroke-width="16"
        :style="{ stroke: slice.color }"
        :stroke-dasharray="slice.dash"
        :stroke-dashoffset="slice.offset"
        transform="rotate(-90 58 58)"
      />
      <text x="58" y="63" text-anchor="middle" fill="currentColor" style="font-size: 16px; font-weight: 800">{{ center }}</text>
    </svg>
    <ul class="min-w-0 flex flex-1 flex-col gap-1 text-xs">
      <li v-for="slice in slices" :key="slice.label" class="flex items-center gap-1.5">
        <span class="h-2.5 w-2.5 shrink-0 rounded-sm" :style="{ background: slice.color }" />
        <span class="min-w-0 truncate">{{ slice.label }}</span>
        <b class="ml-auto whitespace-nowrap tabular-nums">{{ slice.percent }} %</b>
      </li>
    </ul>
  </div>
</template>
