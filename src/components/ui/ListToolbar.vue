<script setup lang="ts">
/**
 * Barre de filtre commune aux listes (Shlagédex, inventaire) : une ligne de
 * recherche, puis tri + sens + bascule liste/grille + actions propres à la liste.
 * Tous les contrôles font 2,25 rem de haut, avec le même cadre.
 */
interface Option { label: string, value: string | number }

const props = defineProps<{
  search: string
  sortBy: string | number
  sortAsc: boolean
  options: readonly Option[]
  searchPlaceholder?: string
  /** Présentation courante : affiche le bouton liste/grille quand fournie. */
  view?: 'list' | 'grid'
}>()
const emit = defineEmits<{
  (e: 'update:search', value: string): void
  (e: 'update:sortBy', value: string | number): void
  (e: 'update:sortAsc', value: boolean): void
  (e: 'update:view', value: 'list' | 'grid'): void
}>()
const { t } = useI18n()

const ascLabel = computed(() => props.sortAsc
  ? t('components.ui.SortControls.ascending')
  : t('components.ui.SortControls.descending'))
const viewLabel = computed(() => props.view === 'grid'
  ? t('components.ui.ListToolbar.viewList')
  : t('components.ui.ListToolbar.viewGrid'))
</script>

<template>
  <div class="min-w-0 flex flex-col gap-1.5">
    <UiSearchInput
      size="md"
      :model-value="props.search"
      :placeholder="props.searchPlaceholder"
      @update:model-value="emit('update:search', $event)"
    />
    <div class="min-w-0 flex items-center gap-1.5">
      <div class="min-w-0 flex-1">
        <UiSelectOption
          size="md"
          :model-value="props.sortBy"
          :options="props.options"
          :aria-label="t('components.ui.ListToolbar.sortBy')"
          @update:model-value="emit('update:sortBy', $event)"
        />
      </div>
      <button
        v-tooltip="ascLabel"
        type="button"
        class="list-toolbar-btn"
        :aria-label="ascLabel"
        @click="emit('update:sortAsc', !props.sortAsc)"
      >
        <div :class="props.sortAsc ? 'i-carbon-sort-ascending' : 'i-carbon-sort-descending'" aria-hidden="true" />
      </button>
      <button
        v-if="props.view"
        v-tooltip="viewLabel"
        type="button"
        class="list-toolbar-btn"
        :aria-label="viewLabel"
        @click="emit('update:view', props.view === 'grid' ? 'list' : 'grid')"
      >
        <div :class="props.view === 'grid' ? 'i-carbon-list' : 'i-carbon-grid'" aria-hidden="true" />
      </button>
      <slot name="actions" />
    </div>
  </div>
</template>

<style>
/* Bouton carré de la barre : même cadre que la recherche et le tri. */
.list-toolbar-btn {
  display: flex;
  height: 2.25rem;
  width: 2.25rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  border: 2px solid rgb(148 163 184);
  border-radius: 0.5rem;
  background: #fff;
  color: rgb(51 65 85);
  font-size: 1.125rem;
  transition: background-color 0.14s ease;
}
.list-toolbar-btn:hover {
  background: rgb(241 245 249);
}
.list-toolbar-btn:focus-visible {
  outline: none;
  box-shadow: 0 0 0 2px rgb(var(--brand-500));
}
.dark .list-toolbar-btn {
  border-color: rgb(71 85 105);
  background: rgb(30 41 59);
  color: rgb(241 245 249);
}
.dark .list-toolbar-btn:hover {
  background: rgb(51 65 85);
}
</style>
