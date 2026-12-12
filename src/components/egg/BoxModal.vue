<script setup lang="ts">
import type { EggItemId } from '~/stores/eggBox'
import { eggColorClass } from '~/constants/egg'
import { allItems } from '~/data/items'

const eggMonsModal = useEggMonsModalStore()

const box = useEggBoxStore()
const { t } = useI18n()

const typeEggs = computed(() => eggIds.filter(id => box.eggs[id]))

const breedingEggs = useBreedingEggs()
const isKnown = useKnownShlagemon()
function eggLabel(mon: { id: string, name: string }) {
  return isKnown(mon.id)
    ? t('common.eggOf', {
        name: t(mon.name),
      })
    : t('common.eggUnknown')
}

const hasEggs = computed(() => typeEggs.value.length > 0 || breedingEggs.value.length > 0)

function getItem(id: string) {
  return allItems.find(i => i.id === id)!
}

function openEgg(id: EggItemId) {
  eggMonsModal.open(id, getItem(id))
}
</script>

<template>
  <UiModal v-model="box.isModalOpen" :title="t('components.egg.BoxModal.title')">
    <div class="flex flex-col gap-2">
      <div v-if="hasEggs" class="flex flex-col gap-1 p-1">
        <UiListItem
          v-for="id in typeEggs"
          :key="id"
          as="div"
          class="cursor-pointer items-center justify-between border-b p-1"
          @click="openEgg(id as EggItemId)"
        >
          <template #left>
            <div class="flex items-center gap-1">
              <div v-if="getItem(id).icon" class="h-6 w-6" :class="[getItem(id).icon, getItem(id).iconClass]" />
              <span class="text-sm">{{ t(getItem(id).name) }}</span>
            </div>
          </template>
          <template #right>
            <span class="text-xs font-bold">x{{ box.eggs[id] }}</span>
          </template>
        </UiListItem>
        <UiListItem
          v-for="entry in breedingEggs"
          :key="entry.id"
          as="div"
          class="items-center justify-between border-b p-1"
        >
          <template #left>
            <div class="flex items-center gap-1">
              <div v-if="isKnown(entry.mon.id)" class="i-game-icons:cosmic-egg h-6 w-6" :class="eggColorClass(entry.type)" />
              <ShlagemonSilhouette v-else :id="entry.mon.id" class="h-6 w-6" />
              <span class="text-sm" :class="eggColorClass(entry.type)">
                {{ eggLabel(entry.mon) }}
              </span>
            </div>
          </template>
        </UiListItem>
      </div>
      <span v-else class="text-center text-sm">{{ t('components.egg.BoxModal.empty') }}</span>
    </div>
  </UiModal>
  <EggMonsModal />
</template>
