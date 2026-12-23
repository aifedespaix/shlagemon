<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import WearableItemIcon from '~/components/inventory/WearableItemIcon.vue'
import { combos } from '~/data/combos'
import { allItems } from '~/data/items'

/** Objet tenu. Avec `editable` : boutons équiper / déséquiper ; sinon lecture seule (rien si aucun objet). */
const props = defineProps<{ mon: DexShlagemon, editable?: boolean }>()
const { t } = useI18n()
const equipment = useEquipmentStore()
const equipModal = useWearableEquipModalStore()
const combosStore = useCombosStore()

const heldItem = computed(() => props.mon.heldItemId
  ? allItems.find(i => i.id === props.mon.heldItemId) || null
  : null)

/** Effet lisible : `details` (valeurs chiffrées) sinon `description`. */
const effect = computed(() => {
  const i = heldItem.value
  if (!i)
    return ''
  return i.details
    ? t(i.details, i.detailsParams ?? {})
    : t(i.description, i.descriptionParams ?? {})
})
</script>

<template>
  <ShlagemonDetailBlock v-if="editable || heldItem" :title="t('components.shlagemon.Detail.heldItem')">
    <div v-if="heldItem" class="flex flex-col gap-1.5">
      <div class="flex items-center gap-2 text-sm">
        <WearableItemIcon :item="heldItem" class="h-8 w-8 shrink-0" />
        <span class="min-w-0 flex-1 truncate font-semibold">{{ t(heldItem.name) }}</span>
        <UiButton v-if="editable" size="sm" variant="outline" @click="equipModal.open(mon)">
          {{ t('components.shlagemon.Detail.changeItem') }}
        </UiButton>
        <UiButton
          v-if="editable"
          v-tooltip="t('components.shlagemon.Detail.unequipItemTooltip')"
          type="icon"
          size="sm"
          :aria-label="t('components.shlagemon.Detail.unequipItemTooltip')"
          @click="equipment.unequip(mon.id)"
        >
          <div i-carbon-trash-can />
        </UiButton>
      </div>
      <p class="text-xs text-gray-600 leading-snug dark:text-gray-300">
        {{ effect }}
      </p>
    </div>
    <div v-else class="flex items-center justify-between gap-2 text-sm">
      <span class="text-gray-500 dark:text-gray-400">{{ t('components.shlagemon.Detail.noItem') }}</span>
      <UiButton size="sm" :title="t('components.shlagemon.Detail.equipItemTitle')" @click="equipModal.open(mon)">
        <div i-carbon-add />
        {{ t('components.shlagemon.Detail.equip') }}
      </UiButton>
    </div>
    <button
      v-if="editable"
      type="button"
      class="mt-2 min-h-8 flex items-center self-start gap-1.5 text-xs text-fuchsia-700 font-semibold dark:text-fuchsia-300"
      @click="combosStore.openBook()"
    >
      <span class="i-game-icons:cauldron h-4 w-4" aria-hidden="true" />
      {{ t('components.shlagemon.Detail.comboBook', { found: combosStore.count, total: combos.length }) }}
    </button>
  </ShlagemonDetailBlock>
</template>
