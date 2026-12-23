<script setup lang="ts">
import type { CraftOutcome } from '~/stores/workbench'
import type { Item } from '~/type/item'
import { allItems } from '~/data/items'
import { craftablePotions, recipeCost, recipes } from '~/data/workbench'

const emit = defineEmits<{ (e: 'leave'): void }>()

/** Sous-modale d'une énigme : l'énoncé, puis l'essai (ou la fabrication une fois trouvée). */
const selected = defineModel<string | null>({ required: true })

const { t } = useI18n()
const inventory = useInventoryStore()
const workbench = useWorkbenchStore()

const byId = Object.fromEntries((allItems as readonly Item[]).map(i => [i.id, i]))
const STATS = [
  'attack',
  'defense',
  'vitality',
  'xp',
  'capture',
] as const
const TIERS = ['', 'super-', 'hyper-'] as const

const open = computed({
  get: () => !!selected.value,
  set: (value) => {
    if (!value)
      selected.value = null
  },
})
// Garde l'énigme affichée pendant que la modale se ferme.
const current = shallowRef(recipes[0])
const slots = ref<string[]>([])
const outcome = ref<CraftOutcome | null>(null)
watch(selected, (id) => {
  const recipe = recipes.find(r => r.result === id)
  if (!recipe)
    return
  current.value = recipe
  slots.value = []
  outcome.value = null
})

const item = computed(() => byId[current.value.result])
const known = computed(() => !!workbench.known[current.value.result])
const title = computed(() => known.value
  ? t(item.value.name)
  : t('components.workbench.Modal.riddle', { n: recipes.indexOf(current.value) + 1 }))
const owned = computed(() => current.value.kind === 'gear' && workbench.owns(current.value.result))
const needs = computed(() => Object.entries(recipeCost(current.value))
  .map(([id, need]) => ({ id, need, have: inventory.items[id] ?? 0 })))
const affordable = computed(() => needs.value.every(n => n.have >= n.need))

/** Restant une fois les potions posées sur l'établi. */
const left = (id: string) => (inventory.items[id] ?? 0) - slots.value.filter(s => s === id).length
const stats = computed(() => STATS.filter(stat => TIERS.some(tier => inventory.items[`${tier}${stat}-potion`])))
const hasStock = computed(() => craftablePotions.some(id => inventory.items[id]))

function put(id: string) {
  if (slots.value.length < 3 && left(id) > 0) {
    slots.value.push(id)
    outcome.value = null
  }
}

function attempt(ingredients: readonly string[]) {
  outcome.value = workbench.craft(ingredients)
  slots.value = []
}
</script>

<template>
  <UiModal v-model="open" :title="title" size="sm">
    <div class="flex flex-col gap-2 text-sm">
      <div class="flex items-center gap-3 rounded-lg bg-gray-100 px-3 py-2 dark:bg-gray-800">
        <span
          :class="[item.icon, known ? item.iconClass : 'text-gray-400 op-50']"
          class="shrink-0 text-3xl"
          aria-hidden="true"
        />
        <div class="min-w-0 flex flex-col gap-1">
          <p class="italic">
            {{ t(`components.workbench.RiddleModal.hints.${current.result}`) }}
          </p>
          <p v-if="known" class="text-xs text-gray-600 dark:text-gray-400">
            {{ t(item.description) }}
          </p>
        </div>
      </div>

      <ul v-if="known" class="flex flex-col gap-1">
        <li v-for="need in needs" :key="need.id" class="flex items-center gap-2 border border-gray-300 rounded-lg p-2 dark:border-gray-700">
          <span :class="[byId[need.id].icon, byId[need.id].iconClass]" class="shrink-0 text-2xl" aria-hidden="true" />
          <span class="min-w-0 flex-1 text-xs">{{ t(byId[need.id].name) }}</span>
          <b class="tabular-nums" :class="need.have < need.need ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'">{{ need.have }} / {{ need.need }}</b>
        </li>
      </ul>

      <template v-else>
        <div class="flex justify-center gap-2">
          <button
            v-for="i in 3"
            :key="i"
            v-tooltip="slots[i - 1] ? t(byId[slots[i - 1]].name) : t('components.workbench.RiddleModal.slot')"
            type="button"
            class="h-12 w-12 flex items-center justify-center border-2 border-gray-400 rounded-lg dark:border-gray-600"
            :class="slots[i - 1] ? '' : 'border-dashed'"
            :aria-label="slots[i - 1] ? t('components.workbench.RiddleModal.remove', { item: t(byId[slots[i - 1]].name) }) : t('components.workbench.RiddleModal.slot')"
            @click="slots.splice(i - 1, 1)"
          >
            <span v-if="slots[i - 1]" :class="[byId[slots[i - 1]].icon, byId[slots[i - 1]].iconClass]" class="text-3xl" aria-hidden="true" />
            <span v-else class="i-carbon-add text-xl text-gray-400" aria-hidden="true" />
          </button>
        </div>

        <!-- Le stock en tableau : une ligne par stat, une colonne par palier. -->
        <div v-if="hasStock" class="grid grid-cols-[minmax(0,1.2fr)_repeat(3,minmax(0,1fr))] items-center gap-x-1 gap-y-0.5">
          <span />
          <span v-for="tier in ['normal', 'super', 'hyper']" :key="tier" class="text-center text-xs text-gray-500 dark:text-gray-400">
            {{ t(`components.workbench.RiddleModal.tiers.${tier}`) }}
          </span>
          <template v-for="stat in stats" :key="stat">
            <span class="truncate text-xs font-bold">{{ t(`stores.autoPotion.stat.${stat}`) }}</span>
            <button
              v-for="tier in TIERS"
              :key="tier"
              v-tooltip="t(byId[`${tier}${stat}-potion`].name)"
              type="button"
              class="h-10 flex items-center justify-center gap-1 border border-gray-300 rounded-lg dark:border-gray-700 disabled:op-30"
              :disabled="left(`${tier}${stat}-potion`) <= 0 || slots.length >= 3"
              :aria-label="t(byId[`${tier}${stat}-potion`].name)"
              :data-potion="`${tier}${stat}-potion`"
              @click="put(`${tier}${stat}-potion`)"
            >
              <span :class="[byId[`${tier}${stat}-potion`].icon, byId[`${tier}${stat}-potion`].iconClass]" class="text-xl" aria-hidden="true" />
              <span class="text-xs tabular-nums">{{ left(`${tier}${stat}-potion`) }}</span>
            </button>
          </template>
        </div>
        <p v-else class="text-center text-gray-500 dark:text-gray-400">
          {{ t('components.workbench.RiddleModal.noPotion') }}
        </p>
      </template>
    </div>

    <template #footer>
      <!-- Place réservée au verdict : rien ne saute quand il tombe. -->
      <div class="min-h-14 flex flex-col justify-end">
        <WorkbenchOutcome v-if="outcome" :outcome="outcome" />
      </div>
      <WorkbenchBuyButton v-if="!owned && (known ? !affordable : !hasStock)" @leave="selected = null; emit('leave')" />
      <UiButton v-else-if="known" block :disabled="owned" @click="attempt(current.ingredients)">
        {{ owned ? t('components.workbench.RiddleModal.owned') : t('components.workbench.RiddleModal.craft') }}
      </UiButton>
      <UiButton v-else block :disabled="slots.length < 3" @click="attempt(slots)">
        {{ slots.length < 3 ? t('components.workbench.RiddleModal.place', { n: 3 - slots.length }) : t('components.workbench.RiddleModal.try') }}
      </UiButton>
    </template>
  </UiModal>
</template>
