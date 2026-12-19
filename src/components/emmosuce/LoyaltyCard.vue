<script setup lang="ts">
import { EMM_DISCOUNTS, EMM_SLOTS, EMM_THRESHOLDS } from '~/utils/emmosuce'

/** La cagnotte, en carte de fidélité : cinq tampons, un par palier. */
const props = defineProps<{ points: number, level: number }>()
const { t } = useI18n()

const nextAt = computed(() => EMM_THRESHOLDS[props.level + 1])
const progress = computed(() => {
  if (nextAt.value === undefined)
    return 100
  const lo = EMM_THRESHOLDS[props.level]
  return Math.min(100, Math.round(100 * (props.points - lo) / (nextAt.value - lo)))
})
</script>

<template>
  <section class="loyalty flex flex-col gap-2.5 rounded-2xl p-3.5 text-white">
    <h3 class="flex items-baseline justify-between gap-2 font-bold">
      {{ t('components.panel.Emmosuce.loyalty.title') }}
      <span class="text-xs font-semibold opacity-90">{{ t('components.panel.Emmosuce.loyalty.points', { pts: points }) }}</span>
    </h3>
    <ol class="grid grid-cols-5 gap-1.5">
      <li
        v-for="(_, i) in EMM_THRESHOLDS"
        :key="i"
        class="stamp"
        :class="{ on: i <= level, cur: i === level }"
        :title="t(`components.panel.Emmosuce.level.${i}`)"
      >
        <span aria-hidden="true">{{ i <= level ? '✓' : i + 1 }}</span>
        <span class="sr-only">{{ t(`components.panel.Emmosuce.level.${i}`) }}</span>
      </li>
    </ol>
    <div
      class="h-2 overflow-hidden rounded-full bg-white/20"
      role="progressbar"
      :aria-valuenow="progress"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-label="t('components.panel.Emmosuce.pot.title')"
    >
      <div class="bar h-full rounded-full" :style="{ width: `${progress}%` }" />
    </div>
    <p class="text-sm">
      <b>{{ t(`components.panel.Emmosuce.level.${level}`) }}</b>.
      {{ t('components.panel.Emmosuce.loyalty.perks', { slots: EMM_SLOTS[level], lo: EMM_DISCOUNTS[level][0], hi: EMM_DISCOUNTS[level][1] }) }}
      {{ nextAt === undefined
        ? t('components.panel.Emmosuce.loyalty.max')
        : t('components.panel.Emmosuce.loyalty.more', { n: nextAt - points, name: t(`components.panel.Emmosuce.level.${level + 1}`) }) }}
    </p>
  </section>
</template>

<style scoped>
.loyalty {
  position: relative;
  overflow: hidden;
  background: repeating-linear-gradient(-45deg, transparent 0 14px, rgb(255 255 255 / 0.05) 14px 28px), #14573f;
}
.stamp {
  aspect-ratio: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  border: 2px dashed rgb(255 255 255 / 0.5);
  color: rgb(255 255 255 / 0.7);
  font-size: 0.8rem;
  font-weight: 900;
}
.stamp.on {
  border: 2.5px solid #ffd23f;
  color: #ffd23f;
  background: rgb(255 210 63 / 0.12);
  transform: rotate(-8deg);
}
.stamp.cur {
  border-color: #fff;
  color: #fff;
}
.bar {
  background: #ffd23f;
  transition: width 0.6s;
}
@media (prefers-reduced-motion: reduce) {
  .bar {
    transition: none;
  }
}
</style>
