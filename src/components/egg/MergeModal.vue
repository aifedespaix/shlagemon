<script setup lang="ts">
import type { Egg } from '~/stores/egg'
import type { DexShlagemon } from '~/type/shlagemon'
import { getDuplicateOutcome } from '~/utils/captureInterest'

/**
 * Question posée avant une éclosion qui fusionnerait avec un Shlagémon déjà
 * possédé. « Laisser en attente » garde l'œuf prêt dans l'incubateur.
 */
const props = defineProps<{
  egg: Egg | null
  owned: DexShlagemon | null
  current: number
  total: number
}>()
const emit = defineEmits<{ accept: [], later: [] }>()
const { t } = useI18n()
const eggs = useEggStore()
const anomaly = useAnomalyStore()

const name = computed(() => props.owned
  ? t(props.owned.base.name)
  : '')

/** Effet de la fusion, selon les règles de `captureShlagemon` (un œuf sort niveau 1). */
const preview = computed(() => {
  const { egg, owned } = props
  if (!egg || !owned)
    return null
  const base = eggs.hatchBase(egg)
  // Wem sort avec une rareté égale à son niveau, donc 1.
  const rarity = base.id === 'wem'
    ? 1
    : egg.rarity
  const outcome = getDuplicateOutcome(
    { base, lvl: 1, rarity, isShiny: false } as DexShlagemon,
    [owned],
    anomaly.maxRarity,
    anomaly.levelLossPerRarity,
  )
  if (outcome?.kind !== 'rarity')
    return null
  return {
    rarity: owned.rarity + outcome.gain,
    lvl: owned.lvl + outcome.levelDelta,
  }
})

/** Échap ou croix = plus tard : rien n'est perdu. */
function onClose() {
  if (props.egg)
    emit('later')
}
</script>

<template>
  <UiModal
    :model-value="!!(egg && owned)"
    size="sm"
    :title="t('components.egg.MergeModal.title')"
    :close-on-outside-click="false"
    @close="onClose"
  >
    <div v-if="owned" class="flex flex-col items-center gap-3 p-1">
      <p
        v-if="total > 1"
        class="self-start rounded-full bg-brand-500/15 px-2.5 py-0.5 text-xs text-brand-ink font-semibold"
      >
        {{ t('components.egg.MergeModal.counter', { current, total }) }}
      </p>
      <div class="h-28 w-28">
        <ShlagemonImage :id="owned.base.id" :alt="name" :shiny="owned.isShiny" :ultra="!!owned.isUltra" />
      </div>
      <p class="text-center font-bold">
        {{ t('components.egg.MergeModal.owned', { name }) }}
      </p>

      <dl v-if="preview" class="grid grid-cols-2 w-full gap-2 text-center" data-test="egg-merge-preview">
        <div class="border border-gray-200 rounded-xl p-2 dark:border-gray-700">
          <dt class="text-xs opacity-70">
            {{ t('components.egg.MergeModal.rarity') }}
          </dt>
          <dd class="font-bold tabular-nums">
            {{ owned.rarity }} → <span class="text-green-600 dark:text-green-400">{{ preview.rarity }}</span>
          </dd>
        </div>
        <div class="border border-gray-200 rounded-xl p-2 dark:border-gray-700">
          <dt class="text-xs opacity-70">
            {{ t('components.egg.MergeModal.level') }}
          </dt>
          <dd class="font-bold tabular-nums">
            <template v-if="preview.lvl === owned.lvl">
              {{ owned.lvl }}
            </template>
            <template v-else>
              {{ owned.lvl }} → <span class="text-red-600 dark:text-red-400">{{ preview.lvl }}</span>
            </template>
          </dd>
        </div>
      </dl>
      <p class="text-center text-sm opacity-80">
        {{ preview ? t('components.egg.MergeModal.xpReset') : t('components.egg.MergeModal.maxRarity') }}
      </p>

      <div class="w-full flex flex-col gap-2">
        <UiButton block size="lg" variant="plain" tone="brand" data-test="egg-merge-accept" @click="emit('accept')">
          {{ t('components.egg.MergeModal.yes') }}
        </UiButton>
        <UiButton block size="lg" variant="outline" tone="neutral" data-test="egg-merge-later" @click="emit('later')">
          {{ t('components.egg.MergeModal.later') }}
        </UiButton>
      </div>
      <p class="text-center text-xs opacity-70 -mt-1">
        {{ t('components.egg.MergeModal.laterNote') }}
      </p>
    </div>
  </UiModal>
</template>
