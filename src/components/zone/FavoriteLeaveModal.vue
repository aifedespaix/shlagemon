<script setup lang="ts">
/**
 * À la sortie d'une zone où un Shlagémon de prédilection a été imposé comme
 * principal : reprendre le principal d'origine, ou garder celui qui a été imposé.
 */
const store = useZoneFavoriteStore()
const { t } = useI18n()

const open = computed({
  get: () => !!store.leave,
  // Fermer sans choisir = garder le principal actuel.
  set: (v: boolean) => {
    if (!v && store.leave)
      store.resolve(false)
  },
})
</script>

<template>
  <UiModal v-model="open" size="sm" :title="t('components.zone.FavoriteLeaveModal.title')">
    <div v-if="store.leave" class="flex flex-col gap-3">
      <p class="text-sm">
        {{ t('components.zone.FavoriteLeaveModal.text', { current: t(store.leave.current.base.name), origin: t(store.leave.origin.base.name) }) }}
      </p>
      <div class="grid grid-cols-2 gap-2">
        <div v-for="key in (['origin', 'current'] as const)" :key="key" class="flex flex-col items-center gap-1 rounded-xl bg-black/5 p-2 dark:bg-white/10">
          <ShlagemonImage :id="store.leave[key].base.id" :alt="t(store.leave[key].base.name)" :shiny="store.leave[key].isShiny" :ultra="store.leave[key].isUltra" class="h-14 object-contain" />
          <span class="max-w-full truncate text-sm font-semibold">{{ t(store.leave[key].base.name) }}</span>
          <span class="text-xs tabular-nums opacity-70">{{ t('components.multiExp.Modal.level', { lvl: store.leave[key].lvl }) }}</span>
        </div>
      </div>
    </div>
    <template #footer>
      <div v-if="store.leave" class="flex gap-2">
        <UiButton class="flex-1" variant="tonal" tone="neutral" @click="store.resolve(false)">
          {{ t('components.zone.FavoriteLeaveModal.keep', { name: t(store.leave.current.base.name) }) }}
        </UiButton>
        <UiButton class="flex-1" @click="store.resolve(true)">
          {{ t('components.zone.FavoriteLeaveModal.restore', { name: t(store.leave.origin.base.name) }) }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
