<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { useDexDetailModalStore } from '~/stores/dexDetailModal'

/**
 * Condition d'évolution et progression. Avec `editable`, ajoute le raccourci
 * vers l'évolution déjà possédée et la case « autoriser l'évolution ».
 */
const props = defineProps<{ mon: DexShlagemon, editable?: boolean }>()
const { t } = useI18n()
const store = useShlagedexStore()
const detailModal = useDexDetailModalStore()

const ownedEvolution = computed(() => {
  const evo = props.mon.base.evolution
  return evo
    ? store.shlagemons.find(m => m.base.id === evo.base.id) || null
    : null
})

const info = computed(() => {
  const evo = props.mon.base.evolution
  if (!evo)
    return null
  const { condition } = evo
  if (condition.type === 'lvl')
    return t('components.shlagemon.Detail.evolveByLevel', { level: condition.value })
  if (condition.type === 'item') {
    return t('components.shlagemon.Detail.evolveByItem', {
      item: t(condition.value.name),
    })
  }
  return null
})

const progress = computed(() => {
  const evo = props.mon.base.evolution
  if (!evo || evo.condition.type !== 'lvl')
    return null
  const target = evo.condition.value
  return {
    target,
    ratio: Math.min(1, props.mon.lvl / target),
    ready: props.mon.lvl >= target,
  }
})

const allowEvolution = computed({
  get: () => props.mon.allowEvolution ?? true,
  set: (val: boolean) => {
    // eslint-disable-next-line vue/no-mutating-props
    props.mon.allowEvolution = val
  },
})
</script>

<template>
  <ShlagemonDetailBlock v-if="info" :title="t('components.shlagemon.Detail.evolution')">
    <button
      v-if="editable && ownedEvolution"
      type="button"
      class="evo-row w-full text-left"
      @click="detailModal.open(ownedEvolution!)"
    >
      <span class="flex-1">{{ info }}</span>
      <BallIcon class="h-4 w-4 shrink-0" />
    </button>
    <p v-else class="evo-row">
      {{ info }}
    </p>
    <ShlagemonEvolutionMergeNotice
      v-if="mon.base.evolution && mon.allowEvolution !== false"
      :mon="mon"
      :to="mon.base.evolution.base"
      compact
    />
    <template v-if="progress">
      <ShlagemonDetailBar
        small
        :ratio="progress.ratio"
        :color="progress.ready ? 'bg-emerald-500' : 'bg-brand'"
        :now="mon.lvl"
        :max="progress.target"
        :label="t('components.shlagemon.Detail.evolution')"
      />
      <p class="text-xs text-gray-500 dark:text-gray-400">
        {{ progress.ready
          ? t('components.shlagemon.Detail.evolveReady')
          : t('components.shlagemon.Detail.evolveProgress', { level: mon.lvl, target: progress.target }) }}
      </p>
    </template>
    <UiCheckBox v-if="editable" v-model="allowEvolution" class="flex items-center gap-2 text-sm">
      {{ t('components.shlagemon.Detail.allowEvolution') }}
    </UiCheckBox>
  </ShlagemonDetailBlock>
</template>

<style scoped>
.evo-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2.75rem;
  border-radius: 0.5rem;
  padding: 0.25rem 0.75rem;
  font-size: 0.875rem;
  font-weight: 600;
  background: rgb(0 0 0 / 0.05);
}
.dark .evo-row {
  background: rgb(255 255 255 / 0.07);
}
button.evo-row:hover {
  background: rgb(0 0 0 / 0.09);
}
.dark button.evo-row:hover {
  background: rgb(255 255 255 / 0.12);
}
</style>
