<script setup lang="ts">
import type { CraftOutcome } from '~/stores/workbench'
import { bouillie } from '~/data/items/cocktails'
import { craftablePotions, craftParts, recipeCost, recipes, SECRET_AFTER } from '~/data/workbench'
import { itemEffect } from '~/utils/itemEffect'
import { byId } from './shared'

/** Les énigmes : un brevet à la fois, trois tubes à remplir soi-même. */
const emit = defineEmits<{
  (e: 'done', outcome: CraftOutcome | null): void
  (e: 'mixing', value: boolean): void
  (e: 'say', text: string): void
  (e: 'hint', text: string): void
}>()

const { t } = useI18n()
const inventory = useInventoryStore()
const workbench = useWorkbenchStore()
const audio = useAudioStore()
const dex = useShlagedexStore()
const { working, duration, start } = useCraftWork(1500)
watch(working, value => emit('mixing', value))

const solved = computed(() => recipes.filter(r => workbench.done(r.result)).length)
/** Les brevets sortent une fois assez d'énigmes de base résolues (et ne se rangent plus ensuite). */
const basics = computed(() => recipes.filter(r => !r.grade && workbench.done(r.result)).length)
const secretsOpen = computed(() => basics.value >= SECRET_AFTER
  || recipes.some(r => r.grade === 'secret' && workbench.known[r.result]))

/** Recette connue, payable tout de suite, et pas déjà au fond du sac. */
function ready(recipe: typeof recipes[number]) {
  return !!workbench.known[recipe.result]
    && !(recipe.kind === 'gear' && workbench.owns(recipe.result))
    && Object.entries(recipeCost(recipe)).every(([id, n]) => (inventory.items[id] ?? 0) >= n)
}

const tiles = computed(() => recipes.map((recipe, index) => ({
  recipe,
  number: index + 1,
  item: byId[recipe.result],
  grade: recipe.grade ?? recipe.kind,
  locked: recipe.grade === 'secret' && !secretsOpen.value,
  known: !!workbench.known[recipe.result],
  done: workbench.done(recipe.result),
  ready: ready(recipe),
})))

const current = ref((recipes.find(r => !workbench.done(r.result)) ?? recipes[0]).result)
const recipe = computed(() => recipes.find(r => r.result === current.value) ?? recipes[0])
const number = computed(() => recipes.indexOf(recipe.value) + 1)
const item = computed(() => byId[recipe.value.result])
const slots = ref<string[]>([])
const outcome = ref<CraftOutcome | null>(null)

watch(current, () => emit('hint', t(`components.workbench.Bench.hints.${current.value}`)), { immediate: true })

const known = computed(() => !!workbench.known[recipe.value.result])
const owned = computed(() => recipe.value.kind === 'gear' && workbench.owns(recipe.value.result))
const needs = computed(() => Object.entries(recipeCost(recipe.value))
  .map(([id, need]) => ({ id, need, have: inventory.items[id] ?? 0 })))
const affordable = computed(() => needs.value.every(n => n.have >= n.need))
/** Matos et verres qui peuvent servir d'ingrédient, parmi ceux du sac. */
const parts = computed(() => craftParts.filter(id => id !== recipe.value.result && inventory.items[id]))
const hasStock = computed(() => craftablePotions.some(id => inventory.items[id]) || parts.value.length > 0)
const worn = computed(() => needs.value.some(n => n.have < n.need && dex.shlagemons.some(m => m.heldItemId === n.id)))

/** La première potion qui manque à la recette connue, pour aller l'acheter. */
const shopping = computed(() => needs.value.find(n => n.have < n.need && craftablePotions.includes(n.id))?.id)

const { canBuy, buy } = useBuyPotion(() => known.value ? shopping.value : 'attack-potion')
/** Recette hors de portée, ou rien à verser : le bouton mène à la boutique. */
const toShop = computed(() => !owned.value && (known.value
  ? !affordable.value
  : !hasStock.value) && canBuy.value)

/** Restant une fois les ingrédients versés. */
const left = (id: string) => (inventory.items[id] ?? 0) - slots.value.filter(s => s === id).length
const tags = computed(() => Object.fromEntries(slots.value.map(id => [id, `×${slots.value.filter(s => s === id).length}`])))

function open(tile: typeof tiles.value[number]) {
  if (working.value)
    return
  if (tile.locked)
    return emit('say', t('components.workbench.Bench.locked', { n: basics.value, total: SECRET_AFTER }))
  current.value = tile.recipe.result
  slots.value = []
  outcome.value = null
  emit('done', null)
}
function put(id: string) {
  if (!working.value && slots.value.length < 3 && left(id) > 0) {
    slots.value.push(id)
    outcome.value = null
    emit('done', null)
    audio.playSynthSfx('lootStep0')
  }
}
function pour(index: number) {
  if (!working.value)
    slots.value.splice(index, 1)
}

function attempt(ingredients: readonly string[]) {
  const pending = [...ingredients]
  outcome.value = null
  start(() => {
    outcome.value = workbench.craft(pending)
    slots.value = []
    emit('done', outcome.value)
    if (outcome.value.kind === 'crafted')
      audio.playSynthSfx('lootRare')
    else if (outcome.value.kind === 'mush')
      audio.playSynthSfx('capFail')
  })
}

const off = computed(() => known.value
  ? owned.value || !affordable.value
  : slots.value.length < 3)
const label = computed(() => {
  if (toShop.value)
    return t('components.workbench.Dock.buy')
  if (known.value) {
    return t(`components.workbench.Bench.${owned.value
      ? 'owned'
      : affordable.value ? 'craft' : 'missing'}`)
  }
  return slots.value.length < 3
    ? t('components.workbench.Bench.place', { n: 3 - slots.value.length })
    : t('components.workbench.Bench.try')
})
function go() {
  if (toShop.value)
    return buy()
  if (!off.value)
    return attempt(known.value ? recipe.value.ingredients : slots.value)
  if (owned.value)
    return emit('say', t('components.workbench.Bench.why.owned'))
  emit('say', t(`components.workbench.Bench.why.${known.value ? 'missing' : 'place'}`))
}

const mush = computed(() => outcome.value?.kind === 'mush')
const tubes = computed(() => [0, 1, 2].map((i) => {
  const id = known.value ? recipe.value.ingredients[i] : slots.value[i]
  return id
    ? { icon: byId[id].icon!, iconClass: byId[id].iconClass }
    : null
}))
const src = computed(() => ({
  name: known.value
    ? t('components.workbench.Bench.noted')
    : t('components.workbench.Bench.poured', { n: slots.value.length }),
}))
const out = computed(() => {
  const shown = mush.value ? bouillie : item.value
  return {
    icon: shown.icon!,
    iconClass: known.value || mush.value
      ? shown.iconClass
      : '',
    unknown: !known.value && !mush.value,
    name: known.value
      ? t(item.value.name)
      : t('components.panel.Workbench.riddle', { n: number.value }),
    count: known.value
      ? t('components.workbench.Bench.have', { n: inventory.items[recipe.value.result as keyof typeof inventory.items] ?? 0 })
      : undefined,
  }
})
const screen = computed(() => t(`components.workbench.Machine.screen.${working.value
  ? 'busy'
  : known.value ? 'patent' : 'guess'}`))
const stamp = computed(() => {
  if (outcome.value?.kind === 'crafted')
    return t('components.workbench.Armory.stamp')
  return mush.value
    ? t('components.workbench.Bench.failed')
    : ''
})
</script>

<template>
  <WorkbenchStation>
    <template #machine>
      <div class="tiles tiny-scrollbar" :aria-label="t('components.workbench.Bench.patents', { n: solved, total: recipes.length })">
        <button
          v-for="tile in tiles"
          :key="tile.recipe.result"
          v-tooltip="tile.known ? t(tile.item.name) : t('components.panel.Workbench.riddle', { n: tile.number })"
          type="button"
          class="tile"
          :class="[tile.grade, { ready: tile.ready }]"
          :aria-pressed="current === tile.recipe.result"
          :aria-label="tile.known ? t(tile.item.name) : t('components.panel.Workbench.riddle', { n: tile.number })"
          :data-recipe="tile.recipe.result"
          @click="open(tile)"
        >
          <span v-if="tile.locked" class="i-carbon-locked op-50" aria-hidden="true" />
          <span v-else-if="tile.known" :class="[tile.item.icon, tile.item.iconClass]" class="text-2xl" aria-hidden="true" />
          <b v-else>{{ tile.number }}</b>
          <span v-if="tile.done" class="i-carbon-checkmark-filled done" :aria-label="t('components.panel.Workbench.solved')" />
        </button>
      </div>
      <WorkbenchMachine
        :screen="screen"
        :light="working ? 'busy' : off ? 'off' : 'ready'"
        :tubes="tubes"
        :src="src"
        :out="out"
        :effect="known ? itemEffect(item, t) : ''"
        :stamp="stamp"
        :mixing="working"
        :removable="!known"
        @pour="pour"
      >
        <!-- Le verdict s'ajoute sans chasser l'énoncé, qu'Elizabeth répète. -->
        <WorkbenchOutcome
          v-if="outcome"
          :outcome="outcome"
          :details="'item' in outcome && outcome.item !== recipe.result"
          class="mx-2 !mb-1 !px-2 !py-1 !text-xs"
        />
      </WorkbenchMachine>
    </template>
    <template #shelf>
      <ul v-if="known" class="flex flex-col gap-1">
        <li v-for="need in needs" :key="need.id" class="need">
          <span :class="[byId[need.id].icon, byId[need.id].iconClass]" class="shrink-0 text-2xl" aria-hidden="true" />
          <span class="min-w-0 flex-1 text-xs">{{ t(byId[need.id].name) }}</span>
          <b class="tabular-nums" :class="need.have < need.need ? 'short' : ''">{{ need.have }} / {{ need.need }}</b>
        </li>
      </ul>
      <template v-else>
        <WorkbenchShelf :tags="tags" :poured="slots" :disabled="working" @pick="put" />
        <!-- Les chefs-d'œuvre repartent d'objets : ils ont leur propre rangée. -->
        <div v-if="parts.length" class="parts">
          <span class="text-xs">{{ t('components.workbench.Bench.parts') }}</span>
          <button
            v-for="id in parts"
            :key="id"
            v-tooltip="t(byId[id].name)"
            type="button"
            class="part"
            :disabled="working || left(id) <= 0 || slots.length >= 3"
            :aria-label="t(byId[id].name)"
            :data-potion="id"
            @click="put(id)"
          >
            <span :class="[byId[id].icon, byId[id].iconClass]" class="text-2xl" aria-hidden="true" />
            <span class="text-[11px] leading-none tabular-nums">{{ left(id) }}</span>
          </button>
        </div>
      </template>
      <p v-if="known && !owned && worn" class="text-center text-xs">
        {{ t('components.workbench.Bench.worn') }}
      </p>
    </template>
    <template #dock>
      <WorkbenchDock :label="label" :off="off && !toShop" :working="working" :duration="duration" @go="go" />
    </template>
  </WorkbenchStation>
</template>

<style scoped>
.tiles {
  display: flex;
  flex: none;
  gap: 0.25rem;
  overflow-x: auto;
}
.tile {
  position: relative;
  display: grid;
  width: 2.75rem;
  height: 2.75rem;
  flex: none;
  place-items: center;
  border: 2px solid transparent;
  border-radius: 0.65rem;
  background: var(--panel);
  cursor: pointer;
}
.tile.master {
  border-bottom-color: #eab308;
}
.tile.secret {
  border-bottom-color: #ef4444;
}
.tile.ready {
  background: rgb(var(--brand-solid) / 0.2);
}
.tile[aria-pressed='true'] {
  border-color: rgb(var(--brand-solid));
}
.done {
  position: absolute;
  top: 0;
  right: 0;
  color: #16a34a;
  font-size: 0.75rem;
}
.need,
.parts {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: 0.65rem;
  background: var(--panel);
  padding: 0.35rem 0.6rem;
}
.parts {
  flex-wrap: wrap;
  gap: 0.25rem;
}
.part {
  display: flex;
  width: 2.75rem;
  height: 2.75rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 0.6rem;
  background: var(--panel2);
  cursor: pointer;
}
.part:disabled {
  cursor: default;
  opacity: 0.35;
}
.short {
  color: #d97706;
}
@container lab (min-width: 620px) {
  .tiles {
    display: grid;
    grid-template-columns: repeat(8, minmax(0, 1fr));
  }
  .tile {
    width: 100%;
  }
}
@container lab (max-height: 500px) {
  .tile {
    height: 2.25rem;
  }
}
</style>
