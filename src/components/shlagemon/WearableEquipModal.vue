<script setup lang="ts">
import type { Item } from '~/type/item'
import { keepBestTiers } from '~/composables/useWornItems'

/** Choix de l'objet à faire porter : libres et déjà portés (avec la bouille du porteur). */
const store = useWearableEquipModalStore()
const filter = useInventoryFilterStore()
const { t } = useI18n()

/** Ce que fait l'objet, chiffres compris (comme sur la fiche « Objet tenu »). */
function effect(item: Item) {
  return item.details
    ? t(item.details, item.detailsParams ?? {})
    : t(item.description, item.descriptionParams ?? {})
}

const bestOptions = computed(() => keepBestTiers(store.options))
const hiddenCount = computed(() => store.options.length - bestOptions.value.length)
const bestToggle = useBestOnlyToggle(() => bestOptions.value.length)
const visible = computed(() => filter.bestOnly ? bestOptions.value : store.options)
</script>

<template>
  <UiModal v-model="store.isVisible" :title="t('components.shlagemon.WearableEquipModal.title')">
    <!-- Le filtre reste en place, seule la liste défile. -->
    <div class="min-h-0 flex flex-col gap-2">
      <UiToggleBar v-if="hiddenCount" :options="[bestToggle]" @toggle="filter.bestOnly = !filter.bestOnly" />
      <div v-if="visible.length" class="tiny-scrollbar min-h-0 w-full flex flex-col gap-2 overflow-y-auto overscroll-contain p-1">
        <UiListItem
          v-for="o in visible"
          :key="o.key"
          as="button"
          class="items-center justify-between gap-2 text-left"
          @click="store.equip(o.item.id, o.holder?.id)"
        >
          <template #left>
            <div class="relative h-10 w-10 flex shrink-0 items-center justify-center rounded-lg bg-slate-100 p-1.5 dark:bg-white/5">
              <ItemVisual :item="o.item" :alt="t(o.item.name)" class="h-full w-full" />
              <InventoryHolderBadge v-if="o.holder" :mon="o.holder" />
            </div>
          </template>
          <div class="min-w-0 flex flex-1 flex-col leading-tight">
            <span class="font-semibold">{{ t(o.item.name) }}</span>
            <span class="text-xs text-gray-600 leading-snug dark:text-gray-300">{{ effect(o.item) }}</span>
            <span v-if="o.holder" class="truncate text-xs text-brand-ink font-semibold">
              {{ t('components.inventory.ItemCard.wornBy', { name: t(o.holder.base.name) }) }}
            </span>
          </div>
          <template #right>
            <span v-if="!o.holder && o.qty > 1" class="text-xs font-bold">×<UiNum :value="o.qty" /></span>
          </template>
        </UiListItem>
      </div>
      <p v-else class="text-center text-sm">
        {{ t('components.shlagemon.WearableEquipModal.noAvailable') }}
      </p>
    </div>
  </UiModal>
</template>
