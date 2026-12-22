<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { useUseItemModalStore } from '~/stores/useItemModal'

/** Raccourci de la fiche vers les objets du sac utilisables sur ce Shlagémon. */
const props = defineProps<{ mon: DexShlagemon }>()
const { t } = useI18n()
const modal = useUseItemModalStore()
const { all } = useMonItems(() => props.mon, () => false)
</script>

<template>
  <ShlagemonDetailBlock :title="t('components.shlagemon.detail.UseItem.title')">
    <div class="flex items-center justify-between gap-2 text-sm">
      <span class="text-gray-500 dark:text-gray-400">{{ t(`components.shlagemon.detail.UseItem.${all.length ? 'hint' : 'empty'}`) }}</span>
      <UiButton size="sm" class="shrink-0" :disabled="!all.length" @click="modal.open(mon)">
        <div i-carbon-flash />
        {{ t('components.shlagemon.detail.UseItem.open') }}
      </UiButton>
    </div>
  </ShlagemonDetailBlock>
</template>
