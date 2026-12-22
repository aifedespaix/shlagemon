<script setup lang="ts">
import type { BaseShlagemon } from '~/type/shlagemon'
import type { ObtainWay } from '~/utils/obtainGuide'
import { allShlagemons } from '~/data/shlagemons'
import { zonesData } from '~/data/zones'
import { obtainWays } from '~/utils/obtainGuide'

const { t } = useI18n()
const dex = useShlagedexStore()
const modal = useDexMissingModalStore()
const { owned: labOwned, total: labTotal, remaining, locked } = useLabObjective()
const { canAccess } = useZoneAccess(toRef(dex, 'highestLevel'))

const unknown = computed<readonly BaseShlagemon[]>(() => {
  const owned = new Set(dex.shlagemons.map(m => m.base.id))
  return allShlagemons.filter(b => !owned.has(b.id))
})
const missing = computed(() => unknown.value.filter(b => b.speciality !== 'legendary'))
// Légendaires inconnus : ni nom, seulement silhouette + type(s) pour aider à chercher.
const legendaries = computed(() => unknown.value.filter(b => b.speciality === 'legendary'))

/** Species whose guide is shown, `null` for the list. */
const selected = ref<BaseShlagemon | null>(null)
watch(() => modal.isVisible, (visible) => {
  if (!visible)
    selected.value = null
})
// Obtained while the modal was open: back to the list.
watch(unknown, (list) => {
  if (selected.value && !list.some(b => b.id === selected.value!.id))
    selected.value = null
})

function waysOf(mon: BaseShlagemon) {
  return obtainWays(mon, {
    species: allShlagemons,
    zones: zonesData,
    owned: dex.shlagemons,
    canAccess,
  })
}

const ICONS: Record<ObtainWay['kind'], string> = {
  zone: 'i-carbon:location',
  evolve: 'i-carbon:upgrade',
  breed: 'i-mdi:heart-plus',
  egg: 'i-game-icons:egg-eye',
}

/** Missing species with their handiest way, the ones to get right now first. */
const entries = computed(() => {
  if (!modal.isVisible)
    return []
  return missing.value
    .map((mon) => {
      const way = waysOf(mon)[0]
      const later = !way || (way.kind === 'zone' && !way.open) || (way.kind === 'evolve' && !way.owned)
      return { mon, way, later }
    })
    .sort((a, b) => Number(a.later) - Number(b.later))
})
</script>

<template>
  <UiModal v-model="modal.isVisible" size="lg">
    <template #title>
      <div class="i-carbon-search" />
      {{ selected ? t(selected.name) : t('components.shlagemon.MissingModal.title') }}
    </template>

    <div v-if="selected" class="tiny-scrollbar flex flex-col gap-3 overflow-auto">
      <div class="flex items-center gap-3">
        <UiButton size="sm" variant="outline" data-test="guide-back" @click="selected = null">
          <span class="i-carbon:arrow-left" aria-hidden="true" />
          {{ t('components.shlagemon.MissingModal.back') }}
        </UiButton>
        <div class="ml-auto h-14 w-14 shrink-0">
          <ShlagemonImage :id="selected.id" :alt="t(selected.name)" class="object-contain" />
        </div>
      </div>
      <ShlagemonObtainGuide
        :key="selected.id"
        :mon="selected"
        :ways="waysOf(selected)"
        @show="selected = $event"
        @leave="modal.close()"
      />
    </div>

    <div v-else-if="unknown.length === 0" class="text-sm opacity-70">
      {{ t('components.shlagemon.MissingModal.none') }}
    </div>

    <div v-else class="tiny-scrollbar flex flex-col gap-3 overflow-auto">
      <div v-if="locked" class="flex flex-col gap-1.5" data-test="missing-lab-objective">
        <div class="flex items-center justify-between gap-2 text-sm font-bold">
          <span class="flex items-center gap-1.5">
            <span class="i-carbon:chemistry" aria-hidden="true" />
            {{ t('components.shlagemon.MissingModal.labTitle') }}
          </span>
          <span class="tabular-nums">{{ labOwned }} / {{ labTotal }}</span>
        </div>
        <div class="h-2 overflow-hidden rounded-full bg-gray-500/25" role="progressbar" :aria-label="t('components.shlagemon.MissingModal.labTitle')" :aria-valuenow="labOwned" aria-valuemin="0" :aria-valuemax="labTotal">
          <div class="h-full rounded-full bg-brand-500" :style="{ width: `${(labOwned / labTotal) * 100}%` }" />
        </div>
        <p class="text-xs opacity-70">
          {{ t('components.shlagemon.MissingModal.labHint', { total: labTotal, n: remaining }) }}
        </p>
      </div>

      <p v-if="entries.length" class="text-xs opacity-70">
        {{ t('components.shlagemon.MissingModal.pick') }}
      </p>
      <div v-if="entries.length" class="grid grid-cols-1 gap-2 md:grid-cols-3 sm:grid-cols-2">
        <button
          v-for="{ mon, way, later } in entries"
          :key="mon.id"
          type="button"
          class="min-h-14 flex items-center gap-2 border border-gray-300 rounded p-2 text-left dark:border-gray-700 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-gray-800"
          :data-test="`missing-${mon.id}`"
          @click="selected = mon"
        >
          <span class="block h-10 w-10 shrink-0">
            <ShlagemonImage :id="mon.id" :alt="t(mon.name)" class="object-contain" />
          </span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-medium">{{ t(mon.name) }}</span>
            <span v-if="way" class="flex items-center gap-1 text-xs" :class="later ? 'opacity-60' : 'text-brand-600 dark:text-brand-300'">
              <span :class="ICONS[way.kind]" class="shrink-0" aria-hidden="true" />
              <span class="truncate">{{ t(`components.shlagemon.MissingModal.way.${later ? 'later' : way.kind}`) }}</span>
            </span>
          </span>
          <span class="i-carbon:chevron-right shrink-0 opacity-50" aria-hidden="true" />
        </button>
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
