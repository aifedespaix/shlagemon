<script setup lang="ts">
import { eggHexMap } from '~/constants/egg'

/**
 * Shlagémons that can hatch from an egg type: tinted summary (count and
 * discovered ratio) then a grid of tiles, unknown species as silhouettes.
 */
const modal = useEggMonsModalStore()
const { t } = useI18n()

const owned = useKnownShlagemon()

const color = computed(() => eggHexMap[modal.type ?? 'feu'] ?? '#9ca3af')
const known = computed(() => modal.mons.filter(m => owned(m.id)).length)
const ratio = computed(() => modal.mons.length
  ? known.value / modal.mons.length
  : 0)
const eggName = computed(() => modal.item
  ? t(modal.item.name)
  : '')
</script>

<template>
  <UiModal v-model="modal.isVisible" size="md" :title="t('components.egg.MonsModal.title', { name: eggName })">
    <div class="flex flex-col gap-3" :style="{ '--egg': color }">
      <div class="summary">
        <PoulaillerEggArt v-if="modal.type" :type="modal.type" idle class="h-14 shrink-0" />
        <div class="min-w-0 flex flex-1 flex-col gap-1.5">
          <p class="text-sm font-semibold">
            {{ t('components.egg.MonsModal.count', { n: modal.mons.length }, modal.mons.length) }}
          </p>
          <div
            class="bar"
            role="progressbar"
            :aria-valuenow="known"
            aria-valuemin="0"
            :aria-valuemax="modal.mons.length"
            :aria-label="t('components.egg.MonsModal.discovered', { n: known, total: modal.mons.length })"
          >
            <i :style="{ width: `${ratio * 100}%` }" />
          </div>
          <p class="text-xs text-gray-600 dark:text-gray-300">
            {{ t('components.egg.MonsModal.discovered', { n: known, total: modal.mons.length }) }}
          </p>
        </div>
      </div>

      <ul class="grid">
        <li
          v-for="mon in modal.mons"
          :key="mon.id"
          class="tile"
          :class="owned(mon.id) ? '' : 'tile--unknown'"
        >
          <ShlagemonImage
            v-if="owned(mon.id)"
            :id="mon.id"
            :alt="t(mon.name)"
            class="h-16 w-16 object-contain"
          />
          <ShlagemonSilhouette
            v-else
            :id="mon.id"
            class="h-16 w-16 object-contain"
          />
          <span class="name">{{ owned(mon.id) ? t(mon.name) : '???' }}</span>
        </li>
      </ul>

      <p class="text-xs text-gray-500 dark:text-gray-400">
        {{ t('components.egg.MonsModal.note') }}
      </p>
    </div>
  </UiModal>
</template>

<style scoped>
.summary {
  display: flex;
  align-items: center;
  gap: 0.875rem;
  padding: 0.75rem;
  border-radius: 1rem;
  background: color-mix(in srgb, var(--egg) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--egg) 35%, transparent);
}
.bar {
  height: 6px;
  border-radius: 3px;
  background: rgb(128 128 150 / 0.25);
  overflow: hidden;
}
.bar i {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--egg);
  transition: width 0.3s;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(5.5rem, 1fr));
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 0.5rem 0.25rem;
  border: 1px solid rgb(128 128 150 / 0.25);
  border-radius: 0.875rem;
  background: rgb(128 128 150 / 0.07);
  text-align: center;
}
.tile--unknown {
  opacity: 0.7;
}
.name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.75rem;
  line-height: 1.2;
  font-weight: 600;
}
</style>
