<script setup lang="ts">
import type { BaseShlagemon } from '~/type/shlagemon'
import { allShlagemons } from '~/data/shlagemons'

const { t } = useI18n()
const dex = useShlagedexStore()
const modal = useDexMissingModalStore()

const unknown = computed<readonly BaseShlagemon[]>(() => {
  const owned = new Set(dex.shlagemons.map(m => m.base.id))
  return allShlagemons.filter(b => !owned.has(b.id))
})
const missing = computed(() => unknown.value.filter(b => b.speciality !== 'legendary'))
// Légendaires inconnus : ni nom, seulement silhouette + type(s) pour aider à chercher.
const legendaries = computed(() => unknown.value.filter(b => b.speciality === 'legendary'))
</script>

<template>
  <UiModal v-model="modal.isVisible" size="lg">
    <template #title>
      <div class="i-carbon-search" />
      {{ t('components.shlagemon.MissingModal.title') }}
    </template>

    <div v-if="unknown.length === 0" class="text-sm opacity-70">
      {{ t('components.shlagemon.MissingModal.none') }}
    </div>

    <div v-else class="tiny-scrollbar flex flex-col gap-3 overflow-auto">
      <div v-if="missing.length" class="grid grid-cols-2 gap-2 md:grid-cols-4 sm:grid-cols-3">
        <div
          v-for="mon in missing"
          :key="mon.id"
          class="flex items-center gap-2 border rounded p-2"
          hover="bg-gray-100 dark:bg-gray-800"
        >
          <div class="h-10 w-10 shrink-0">
            <ShlagemonImage :id="mon.id" :alt="t(mon.name)" class="object-contain" />
          </div>
          <div class="min-w-0">
            <div class="truncate text-sm font-medium">
              {{ t(mon.name) }}
            </div>
            <div v-if="mon.id === 'wem'" class="flex items-center gap-1 text-xs text-pink-500 dark:text-pink-400" data-test="missing-wem-hint">
              <div class="i-game-icons:egg-eye shrink-0" />
              {{ t('components.shlagemon.MissingModal.wemHint') }}
            </div>
          </div>
        </div>
      </div>

      <section v-if="legendaries.length" class="flex flex-col gap-2" data-test="missing-legendaries">
        <h3 class="text-sm font-semibold">
          {{ t('components.shlagemon.MissingModal.legendaries', { count: legendaries.length }) }}
        </h3>
        <p class="text-xs opacity-70">
          {{ t('components.shlagemon.MissingModal.legendariesHint') }}
        </p>
        <div class="grid grid-cols-2 gap-2 md:grid-cols-4 sm:grid-cols-3">
          <div
            v-for="mon in legendaries"
            :key="mon.id"
            class="flex flex-col items-center gap-1 border rounded border-dashed p-2"
          >
            <div class="h-12 w-12">
              <ShlagemonSilhouette :id="mon.id" class="object-contain" />
            </div>
            <div class="flex flex-wrap justify-center gap-1">
              <ShlagemonType v-for="ty in mon.types" :key="ty.id" :value="ty" />
            </div>
          </div>
        </div>
      </section>
    </div>
  </UiModal>

  <!-- a11y helper for reduced motion users -->
  <div class="sr-only" aria-live="polite">
    {{ unknown.length }}
  </div>
</template>
