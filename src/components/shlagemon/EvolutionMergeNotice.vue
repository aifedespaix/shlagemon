<script setup lang="ts">
import type { BaseShlagemon, DexShlagemon } from '~/type'
import { evolutionMergePreview, findOwnedEvolution } from '~/utils/evolutionMerge'

/**
 * Info « vous possédez déjà l'évolution » : le jeu interdit les doublons, les
 * deux Shlagémon sont donc fusionnés. `compact` n'affiche que la phrase
 * d'alerte (fiche, listes), sinon le détail de ce qui est gardé.
 */
const props = defineProps<{ mon: DexShlagemon, to: BaseShlagemon, compact?: boolean }>()
const { t } = useI18n()
const dex = useShlagedexStore()

const owned = computed(() => findOwnedEvolution(props.mon, props.to.id, dex.shlagemons))
const preview = computed(() => owned.value
  ? evolutionMergePreview(props.mon, owned.value)
  : null)
const names = computed(() => ({
  from: t(props.mon.base.name),
  to: t(props.to.name),
}))
</script>

<template>
  <div v-if="owned && preview" class="merge-notice" role="note">
    <div class="flex items-start gap-2">
      <div i-carbon-information class="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <div class="min-w-0 flex flex-col gap-1">
        <p class="font-semibold">
          {{ t('components.shlagemon.EvolutionMergeNotice.title', names) }}
        </p>
        <p v-if="compact" class="opacity-80">
          {{ t('components.shlagemon.EvolutionMergeNotice.compact', names) }}
        </p>
        <template v-else>
          <p class="opacity-80">
            {{ t('components.shlagemon.EvolutionMergeNotice.intro', names) }}
          </p>
          <ul class="list-disc pl-4 opacity-90">
            <li>{{ t('components.shlagemon.EvolutionMergeNotice.best', { lvl: preview.lvl, rarity: preview.rarity }) }}</li>
            <li v-if="preview.shiny">
              {{ t('components.shlagemon.EvolutionMergeNotice.shiny') }}
            </li>
            <li v-if="preview.implants">
              {{ t('components.shlagemon.EvolutionMergeNotice.implants') }}
            </li>
            <li v-if="preview.defeatedSpecies">
              {{ t('components.shlagemon.EvolutionMergeNotice.species') }}
            </li>
            <li v-if="preview.heldItem === 'moves'">
              {{ t('components.shlagemon.EvolutionMergeNotice.itemMoves', names) }}
            </li>
            <li v-else-if="preview.heldItem === 'swap'">
              {{ t('components.shlagemon.EvolutionMergeNotice.itemSwap', names) }}
            </li>
            <li v-else-if="preview.heldItem === 'keep'">
              {{ t('components.shlagemon.EvolutionMergeNotice.itemKeep', names) }}
            </li>
          </ul>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.merge-notice {
  border-radius: 0.5rem;
  border-left: 3px solid rgb(217 119 6);
  background: rgb(245 158 11 / 0.1);
  padding: 0.5rem 0.75rem;
  font-size: 0.8125rem;
  line-height: 1.35;
  text-align: left;
}
</style>
