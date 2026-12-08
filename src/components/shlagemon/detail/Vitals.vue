<script setup lang="ts">
/** PV (couleur selon le niveau restant) et, si fournie, expérience. */
const props = defineProps<{
  hp: number
  hpMax: number
  xp?: number
  xpMax?: number
  maxLevel?: boolean
}>()
const { t } = useI18n()

const max = computed(() => Math.max(1, props.hpMax))
const current = computed(() => Math.max(0, Math.min(props.hp, max.value)))
const ratio = computed(() => current.value / max.value)
const color = computed(() => {
  if (ratio.value <= 0.25)
    return 'bg-red-500'
  if (ratio.value <= 0.5)
    return 'bg-amber-500'
  return 'bg-emerald-500'
})
const showXp = computed(() => props.xp !== undefined && props.xpMax !== undefined)
const xpRatio = computed(() => props.maxLevel
  ? 1
  : Math.min(1, (props.xp ?? 0) / Math.max(1, props.xpMax ?? 1)))
</script>

<template>
  <ShlagemonDetailBlock>
    <div class="flex items-baseline justify-between gap-2 text-sm">
      <h3 class="vlabel">
        {{ t('components.shlagemon.Detail.hp') }}
      </h3>
      <span class="font-bold tabular-nums">{{ current.toLocaleString() }} <span class="text-gray-500 font-normal dark:text-gray-400">/ {{ max.toLocaleString() }}</span></span>
    </div>
    <ShlagemonDetailBar :ratio="ratio" :color="color" :now="current" :max="max" :label="t('components.shlagemon.Detail.hp')" />
    <template v-if="showXp">
      <div class="mt-1 flex items-baseline justify-between gap-2 text-sm">
        <h3 class="vlabel">
          {{ t('components.shlagemon.Detail.xp') }}
        </h3>
        <span v-if="maxLevel" class="font-bold">{{ t('components.shlagemon.Detail.maxLevel') }}</span>
        <span v-else class="font-bold tabular-nums">{{ (xp ?? 0).toLocaleString() }} <span class="text-gray-500 font-normal dark:text-gray-400">/ {{ (xpMax ?? 0).toLocaleString() }}</span></span>
      </div>
      <ShlagemonDetailBar :ratio="xpRatio" color="bg-violet-500" :label="t('components.shlagemon.Detail.xp')" />
    </template>
  </ShlagemonDetailBlock>
</template>

<style scoped>
.vlabel {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgb(107 114 128);
}
.dark .vlabel {
  color: rgb(156 163 175);
}
</style>
