<script setup lang="ts">
import type { CraftOutcome } from '~/stores/workbench'
import type { Item } from '~/type/item'
import { allItems } from '~/data/items'
import { recipeCost, recipes } from '~/data/workbench'

const open = defineModel<boolean>({ required: true })

const { t } = useI18n()
const inventory = useInventoryStore()
const workbench = useWorkbenchStore()

const byId = Object.fromEntries((allItems as readonly Item[]).map(i => [i.id, i]))
const tab = ref<'riddles' | 'melt'>('riddles')
const selected = ref<string | null>(null)
const outcome = ref<CraftOutcome | null>(null)

const solved = computed(() => recipes.filter(r => workbench.done(r.result)).length)

/** Recette connue, payable tout de suite, et pas déjà au fond du sac. */
function ready(recipe: typeof recipes[number]) {
  return !!workbench.known[recipe.result]
    && !(recipe.kind === 'gear' && workbench.owns(recipe.result))
    && Object.entries(recipeCost(recipe)).every(([id, n]) => (inventory.items[id] ?? 0) >= n)
}

const groups = computed(() => (['gear', 'cocktail'] as const).map(kind => ({
  kind,
  tiles: recipes
    .map((recipe, index) => ({
      recipe,
      number: index + 1,
      item: byId[recipe.result],
      known: !!workbench.known[recipe.result],
      done: workbench.done(recipe.result),
      ready: ready(recipe),
    }))
    .filter(tile => tile.recipe.kind === kind),
})))

watch(open, () => {
  tab.value = 'riddles'
  selected.value = null
  outcome.value = null
})
</script>

<template>
  <UiModal v-model="open" :title="t('components.workbench.Modal.title')" size="md">
    <div class="flex flex-col gap-3 text-sm">
      <div class="grid grid-cols-2 gap-1 rounded-lg bg-gray-200 p-1 dark:bg-gray-800" role="tablist">
        <button
          v-for="id in (['riddles', 'melt'] as const)"
          :key="id"
          type="button"
          role="tab"
          class="min-h-10 rounded-md font-bold"
          :class="tab === id ? 'bg-white dark:bg-gray-600' : 'text-gray-600 dark:text-gray-400'"
          :aria-selected="tab === id"
          @click="tab = id; outcome = null"
        >
          {{ t(`components.workbench.Modal.tabs.${id}`) }}
          <span v-if="id === 'riddles'" class="font-normal tabular-nums">{{ solved }}/{{ recipes.length }}</span>
        </button>
      </div>

      <template v-if="tab === 'riddles'">
        <section v-for="group in groups" :key="group.kind" class="flex flex-col gap-1">
          <h3 class="font-bold">
            {{ t(`components.workbench.Modal.groups.${group.kind}`) }}
          </h3>
          <div class="grid grid-cols-4 gap-2">
            <button
              v-for="tile in group.tiles"
              :key="tile.recipe.result"
              v-tooltip="tile.known ? t(tile.item.name) : t('components.workbench.Modal.riddle', { n: tile.number })"
              type="button"
              class="relative min-w-0 flex flex-col items-center justify-start gap-1 border rounded-lg p-2 text-center"
              :class="tile.ready ? 'border-emerald-500' : 'border-gray-300 dark:border-gray-700'"
              :data-recipe="tile.recipe.result"
              @click="selected = tile.recipe.result"
            >
              <span
                :class="[tile.item.icon, tile.known ? tile.item.iconClass : 'text-gray-400 op-50 dark:text-gray-500']"
                class="text-3xl"
                aria-hidden="true"
              />
              <span class="line-clamp-2 text-[11px] leading-tight">
                {{ tile.known ? t(tile.item.name) : t('components.workbench.Modal.riddle', { n: tile.number }) }}
              </span>
              <span v-if="tile.done" class="i-carbon-checkmark-filled absolute right-1 top-1 text-emerald-600 dark:text-emerald-400" :aria-label="t('components.workbench.Modal.solved')" />
              <span v-else-if="!tile.known" class="absolute right-1.5 top-0.5 text-gray-400 font-bold" aria-hidden="true">?</span>
            </button>
          </div>
        </section>
        <p class="text-center text-xs text-gray-500 dark:text-gray-400">
          {{ t('components.workbench.Modal.barTip') }}
        </p>
      </template>

      <WorkbenchMelt v-else @done="outcome = $event" @leave="open = false" />
    </div>
    <template v-if="tab === 'melt'" #footer>
      <div class="min-h-11 flex flex-col justify-end">
        <WorkbenchOutcome v-if="outcome" :outcome="outcome" />
      </div>
    </template>
  </UiModal>
  <WorkbenchRiddleModal v-model="selected" @leave="open = false" />
</template>
