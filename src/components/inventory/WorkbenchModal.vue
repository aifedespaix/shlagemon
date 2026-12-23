<script setup lang="ts">
import type { CraftOutcome } from '~/stores/workbench'
import { allItems } from '~/data/items'
import { CRAFT_COST, craftablePotions, FUSION_SIZE, fusionOf, recipeCost, recipes } from '~/data/workbench'

const open = defineModel<boolean>({ required: true })

const { t } = useI18n()
const inventory = useInventoryStore()
const workbench = useWorkbenchStore()

const byId = Object.fromEntries(allItems.map(i => [i.id, i]))
const slots = ref<string[]>([])
const outcome = ref<CraftOutcome | null>(null)

const stock = computed(() => craftablePotions.filter(id => inventory.items[id]))
/** Restant une fois les potions posées sur l'établi. */
const left = (id: string) => (inventory.items[id] ?? 0) - slots.value.filter(s => s === id).length

function put(id: string) {
  if (slots.value.length < 3 && left(id) > 0) {
    slots.value.push(id)
    outcome.value = null
  }
}

function craft(ingredients: readonly string[]) {
  outcome.value = workbench.craft(ingredients)
  slots.value = []
}

/** Les potions dont le stock permet au moins une fusion. */
const fusions = computed(() => stock.value.flatMap((id) => {
  const fusion = fusionOf(id)
  return fusion && (inventory.items[id] ?? 0) >= FUSION_SIZE
    ? [fusion]
    : []
}))

function fuse(id: string, times: number) {
  outcome.value = workbench.fuse(id, times)
  slots.value = []
}

const message = computed(() => {
  const out = outcome.value
  if (!out)
    return ''
  return t(`components.inventory.WorkbenchModal.${out.kind}`, {
    item: 'item' in out
      ? t(byId[out.item].name)
      : '',
    n: CRAFT_COST,
    qty: out.kind === 'fused'
      ? out.qty
      : 0,
  })
})

function affordable(ingredients: readonly string[]) {
  return Object.entries(recipeCost(ingredients))
    .every(([id, n]) => (inventory.items[id] ?? 0) >= n)
}

watch(open, () => {
  slots.value = []
  outcome.value = null
})
</script>

<template>
  <UiModal v-model="open" :title="t('components.inventory.WorkbenchModal.title')" size="md">
    <div class="flex flex-col gap-3 text-sm">
      <p class="text-gray-600 dark:text-gray-300">
        {{ t('components.inventory.WorkbenchModal.intro', { n: CRAFT_COST, size: FUSION_SIZE }) }}
      </p>

      <div class="flex items-center justify-center gap-2">
        <button
          v-for="i in 3"
          :key="i"
          type="button"
          class="h-14 w-14 flex items-center justify-center border-2 border-gray-400 rounded-lg border-dashed dark:border-gray-600"
          :aria-label="slots[i - 1] ? t(byId[slots[i - 1]].name) : t('components.inventory.WorkbenchModal.slot')"
          @click="slots.splice(i - 1, 1)"
        >
          <span v-if="slots[i - 1]" :class="[byId[slots[i - 1]].icon, byId[slots[i - 1]].iconClass]" class="text-3xl" aria-hidden="true" />
          <span v-else class="i-carbon-add text-xl text-gray-400" aria-hidden="true" />
        </button>
        <UiButton type="primary" :disabled="slots.length < 3" @click="craft(slots)">
          {{ t('components.inventory.WorkbenchModal.try') }}
        </UiButton>
      </div>

      <p v-if="message" class="rounded-lg bg-amber-500/15 px-2 py-1 text-center font-bold" role="status">
        {{ message }}
      </p>

      <div v-if="stock.length" class="grid grid-cols-3 gap-1 sm:grid-cols-4">
        <button
          v-for="id in stock"
          :key="id"
          type="button"
          class="flex flex-col items-center gap-0.5 border border-gray-300 rounded-lg p-1 text-center dark:border-gray-700 disabled:opacity-40"
          :disabled="left(id) <= 0 || slots.length >= 3"
          @click="put(id)"
        >
          <span :class="[byId[id].icon, byId[id].iconClass]" class="text-2xl" aria-hidden="true" />
          <span class="text-[11px] leading-tight">{{ t(byId[id].name) }}</span>
          <span class="text-[11px] font-bold">×{{ left(id) }}</span>
        </button>
      </div>
      <p v-else class="text-center text-gray-500">
        {{ t('components.inventory.WorkbenchModal.noPotion') }}
      </p>

      <template v-if="fusions.length">
        <h3 class="font-bold">
          {{ t('components.inventory.WorkbenchModal.fusions') }}
        </h3>
        <ul class="flex flex-col gap-1">
          <li v-for="fusion in fusions" :key="fusion.from" class="flex flex-wrap items-center gap-x-2 gap-y-1 border border-gray-300 rounded-lg p-2 dark:border-gray-700">
            <span class="flex shrink-0 items-center gap-1" aria-hidden="true">
              <b class="text-xs">{{ FUSION_SIZE }}×</b>
              <span :class="[byId[fusion.from].icon, byId[fusion.from].iconClass]" class="text-2xl" />
              <span class="i-carbon-arrow-right text-gray-400" />
              <span :class="[byId[fusion.to].icon, byId[fusion.to].iconClass]" class="text-2xl" />
            </span>
            <span class="min-w-32 flex flex-1 flex-col">
              <b class="text-xs">{{ t(byId[fusion.to].name) }}</b>
              <UiCurrencyAmount :amount="fusion.fee" currency="shlagidolar" class="text-xs" />
            </span>
            <span class="ml-auto flex gap-1">
              <UiButton
                type="valid"
                class="text-xs"
                :disabled="!workbench.fusable(fusion.from)"
                :aria-label="t('components.inventory.WorkbenchModal.fuseInto', { item: t(byId[fusion.to].name) })"
                @click="fuse(fusion.from, 1)"
              >
                {{ t('components.inventory.WorkbenchModal.fuse') }}
              </UiButton>
              <UiButton
                v-if="workbench.fusable(fusion.from) > 1"
                class="text-xs"
                @click="fuse(fusion.from, workbench.fusable(fusion.from))"
              >
                {{ t('components.inventory.WorkbenchModal.fuseAll', { qty: workbench.fusable(fusion.from) }) }}
              </UiButton>
            </span>
          </li>
        </ul>
      </template>

      <h3 class="font-bold">
        {{ t('components.inventory.WorkbenchModal.recipes') }}
      </h3>
      <ul class="flex flex-col gap-1">
        <li v-for="recipe in recipes" :key="recipe.result" class="flex items-center gap-2 border border-gray-300 rounded-lg p-2 dark:border-gray-700">
          <template v-if="workbench.known[recipe.result]">
            <span :class="[byId[recipe.result].icon, byId[recipe.result].iconClass]" class="shrink-0 text-3xl" aria-hidden="true" />
            <span class="min-w-0 flex flex-1 flex-col">
              <b>{{ t(byId[recipe.result].name) }}</b>
              <span class="text-xs">{{ t(byId[recipe.result].description) }}</span>
              <span class="text-[11px] text-gray-500">
                {{ Object.entries(recipeCost(recipe.ingredients)).map(([id, n]) => `${n} × ${t(byId[id].name)}`).join(', ') }}
              </span>
            </span>
            <UiButton
              type="valid"
              class="text-xs"
              :disabled="workbench.owns(recipe.result) || !affordable(recipe.ingredients)"
              @click="craft(recipe.ingredients)"
            >
              {{ workbench.owns(recipe.result) ? t('components.inventory.WorkbenchModal.done') : t('components.inventory.WorkbenchModal.craft') }}
            </UiButton>
          </template>
          <template v-else>
            <span class="i-carbon-help shrink-0 text-3xl text-gray-400" aria-hidden="true" />
            <span class="text-xs italic">{{ t(`components.inventory.WorkbenchModal.hints.${recipe.result}`) }}</span>
          </template>
        </li>
      </ul>
    </div>
  </UiModal>
</template>
