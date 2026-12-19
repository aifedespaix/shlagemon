<script setup lang="ts">
import type { DexShlagemon } from '~/type'
import { findOwnedEvolution } from '~/utils/evolutionMerge'

const store = useEvolutionItemStore()
const { t } = useI18n()

const dex = useShlagedexStore()

/** Évolution visée par l'objet, si le joueur la possède déjà (fusion). */
function mergeTarget(mon: DexShlagemon) {
  const item = store.current
  if (!item)
    return null
  const evo = (mon.base.evolutions ?? (mon.base.evolution
    ? [mon.base.evolution]
    : []))
    .find(e => e.condition.type === 'item' && e.condition.value.id === item.id)
  return evo && findOwnedEvolution(mon, evo.base.id, dex.shlagemons)
    ? evo.base
    : null
}

const itemName = computed(() => store.current
  ? t(store.current.name)
  : '')
</script>

<template>
  <UiModal v-model="store.isVisible" :title="store.current ? t('components.inventory.EvolutionItemModal.title', { name: itemName }) : ''">
    <div class="flex flex-col gap-2">
      <div v-if="store.availableMons.length" class="tiny-scrollbar flex flex-1 flex-col gap-2 overflow-auto p-1">
        <UiListItem
          v-for="mon in store.availableMons"
          :key="mon.id"
          as="div"
          class="items-center justify-between border rounded p-2"
        >
          <template #left>
            <div class="flex items-center gap-2">
              <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="aspect-1 max-w-24!" />
              <div class="flex flex-col">
                <span>{{ t(mon.base.name) }} (lvl {{ mon.lvl }})</span>
                <span v-if="mergeTarget(mon)" class="text-xs text-amber-600 dark:text-amber-400">
                  {{ t('components.inventory.EvolutionItemModal.willMerge', { to: t(mergeTarget(mon)!.name) }) }}
                </span>
              </div>
            </div>
          </template>
          <template #right>
            <UiButton class="text-xs" @click="store.useOn(mon)">
              {{ t('components.inventory.EvolutionItemModal.evolve') }}
            </UiButton>
          </template>
        </UiListItem>
      </div>
      <p v-else class="text-center text-sm">
        {{ t('components.inventory.EvolutionItemModal.noCompatible') }}
      </p>
    </div>
  </UiModal>
</template>
