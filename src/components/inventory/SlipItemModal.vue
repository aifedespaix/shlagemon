<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/**
 * Objets exclusifs de Slip Road : choix du Shlagémon, puis relecture de ce que
 * l'objet fait vraiment (le texte « honnête » de la fiche) avant de confirmer.
 */
const store = useSlipItemStore()
const dex = useShlagedexStore()
const { t } = useI18n()

const itemName = computed(() => (store.current
  ? t(store.current.name)
  : ''))
const picking = computed({
  get: () => store.isVisible && !store.target,
  set: (value: boolean) => {
    if (!value && !store.target)
      store.close()
  },
})
const confirming = computed({
  get: () => store.isVisible && !!store.target,
  set: (value: boolean) => {
    if (!value)
      store.close()
  },
})
const disabledIds = computed(() => dex.shlagemons.filter(m => store.reasonFor(m)).map(m => m.id))

function select(mon: DexShlagemon) {
  store.target = mon
}
</script>

<template>
  <ShlagemonSelectModal
    v-model="picking"
    :title="store.current ? t('components.inventory.SlipItemModal.title', { name: itemName }) : ''"
    :disabled-ids="disabledIds"
    :close-on-select="false"
    @select="select"
  />
  <UiModal v-model="confirming" size="sm" :title="itemName">
    <div v-if="store.current && store.target" class="flex flex-col gap-3 text-sm">
      <div class="flex items-center gap-3">
        <ShlagemonImage :id="store.target.base.id" :alt="t(store.target.base.name)" :shiny="store.target.isShiny" :ultra="store.target.isUltra" class="aspect-1 shrink-0 max-w-16!" />
        <div class="min-w-0">
          <div class="truncate font-bold">
            {{ t(store.target.base.name) }}
          </div>
          <div class="text-xs text-gray-600 dark:text-gray-300">
            {{ t('components.inventory.SlipItemModal.level', { lvl: store.target.lvl }) }}
          </div>
        </div>
      </div>
      <p class="border-l-4 border-red-700 rounded bg-red-50 p-2 text-xs dark:bg-red-950/40">
        {{ t(store.current.details ?? store.current.description) }}
      </p>
      <div class="flex justify-end gap-2">
        <UiButton variant="outline" tone="neutral" @click="store.target = null">
          {{ t('components.inventory.SlipItemModal.back') }}
        </UiButton>
        <UiButton tone="danger" @click="store.confirm()">
          {{ t('components.inventory.SlipItemModal.use') }}
        </UiButton>
      </div>
    </div>
  </UiModal>
</template>
