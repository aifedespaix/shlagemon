<script setup lang="ts">
import type { CraftOutcome } from '~/stores/workbench'
import type { Item } from '~/type/item'
import { allItems } from '~/data/items'
import { bouillie } from '~/data/items/cocktails'
import { craftablePotions, craftParts, recipeCost, recipes } from '~/data/workbench'
import { itemEffect } from '~/utils/itemEffect'

/** L'Edison™ : trois tubes, un bouton, et la fiole de sortie. */
const props = defineProps<{ recipeId: string, back?: boolean }>()
const emit = defineEmits<{
  (e: 'back'): void
  (e: 'mixing', value: boolean): void
  (e: 'done', outcome: CraftOutcome): void
}>()

const { t } = useI18n()
const inventory = useInventoryStore()
const workbench = useWorkbenchStore()
const audio = useAudioStore()
const reduced = useReducedMotion()

const byId = Object.fromEntries((allItems as readonly Item[]).map(i => [i.id, i]))
const STATS = [
  'attack',
  'defense',
  'vitality',
  'xp',
  'capture',
] as const
const TIERS = ['', 'super-', 'hyper-'] as const

// Le parent recrée le composant à chaque énigme.
const recipe = recipes.find(r => r.result === props.recipeId) ?? recipes[0]
const item = byId[recipe.result]
const slots = ref<string[]>([])
const outcome = ref<CraftOutcome | null>(null)
const mixing = ref(false)

const known = computed(() => !!workbench.known[recipe.result])
const owned = computed(() => recipe.kind === 'gear' && workbench.owns(recipe.result))
const needs = computed(() => Object.entries(recipeCost(recipe))
  .map(([id, need]) => ({ id, need, have: inventory.items[id] ?? 0 })))
const affordable = computed(() => needs.value.every(n => n.have >= n.need))

/** Ce qu'on voit dans les tubes : la recette connue, sinon ce que le joueur a versé. */
const tubes = computed(() => [0, 1, 2].map(i => known.value ? recipe.ingredients[i] : slots.value[i]))
/** La fiole de sortie : la Bouillie d'un raté, sinon l'objet de l'énigme. */
const result = computed(() => outcome.value?.kind === 'mush'
  ? bouillie
  : item)

/** Restant une fois les potions versées. */
const left = (id: string) => (inventory.items[id] ?? 0) - slots.value.filter(s => s === id).length
const stats = computed(() => STATS.filter(stat => TIERS.some(tier => inventory.items[`${tier}${stat}-potion`])))
/** Matos et verres qui peuvent servir d'ingrédient, parmi ceux du sac. */
const parts = computed(() => craftParts.filter(id => id !== recipe.result && inventory.items[id]))
const hasStock = computed(() => craftablePotions.some(id => inventory.items[id]) || parts.value.length > 0)
const dex = useShlagedexStore()
const worn = computed(() => needs.value.some(n => n.have < n.need && dex.shlagemons.some(m => m.heldItemId === n.id)))

function put(id: string) {
  if (!mixing.value && slots.value.length < 3 && left(id) > 0) {
    slots.value.push(id)
    outcome.value = null
    audio.playSynthSfx('lootStep0')
  }
}
function pour(index: number) {
  if (!known.value && !mixing.value)
    slots.value.splice(index, 1)
}

let pending: readonly string[] = []
const { start: run } = useTimeoutFn(() => {
  outcome.value = workbench.craft(pending)
  slots.value = []
  mixing.value = false
  emit('mixing', false)
  emit('done', outcome.value)
  if (outcome.value.kind === 'crafted')
    audio.playSynthSfx('lootRare')
  else if (outcome.value.kind === 'mush')
    audio.playSynthSfx('capFail')
}, () => reduced.value ? 0 : 900, { immediate: false })

function attempt(ingredients: readonly string[]) {
  if (mixing.value)
    return
  pending = [...ingredients]
  outcome.value = null
  mixing.value = true
  emit('mixing', true)
  audio.playSynthSfx('lootCharge')
  run()
}
</script>

<template>
  <div class="min-h-0 flex flex-col gap-2">
    <div class="tiny-scrollbar min-h-0 flex flex-1 flex-col gap-2 overflow-y-auto">
      <div class="screen">
        <button v-if="back" type="button" class="back" :aria-label="t('components.workbench.Bench.back')" @click="emit('back')">
          <span class="i-carbon:arrow-left text-lg" aria-hidden="true" />
        </button>
        <div class="min-w-0 flex-1">
          <p class="font-bold">
            {{ known ? t(item.name) : t('components.panel.Workbench.riddle', { n: recipes.indexOf(recipe) + 1 }) }}
          </p>
          <p v-if="known" class="mint text-xs font-bold tabular-nums">
            {{ t('components.workbench.Melt.have', { n: inventory.items[recipe.result as keyof typeof inventory.items] ?? 0 }) }}
          </p>
          <!-- L'énoncé et les stats restent sous le verdict : après un raté on recommence, après un essai réussi on sait ce qu'on a. -->
          <p class="text-xs italic op-80" data-test="hint">
            {{ t(`components.workbench.Bench.hints.${recipe.result}`) }}
          </p>
          <p v-if="known" class="mint mt-1 text-sm font-bold" data-test="stats">
            {{ itemEffect(item, t) }}
          </p>
          <WorkbenchOutcome v-if="outcome" :outcome="outcome" :details="'item' in outcome && outcome.item !== recipe.result" class="mt-1 !mb-0 !px-2 !py-1 !text-xs" />
        </div>
      </div>

      <!-- La machine : les tubes se vident dans la fiole. -->
      <div class="machine" :class="{ mixing }">
        <button
          v-for="(id, i) in tubes"
          :key="i"
          v-tooltip="id ? t(byId[id].name) : t('components.workbench.Bench.slot')"
          type="button"
          class="tube"
          :class="[id ? ['full', byId[id].iconClass] : '', known ? 'locked' : '']"
          :aria-label="id ? (known ? t(byId[id].name) : t('components.workbench.Bench.remove', { item: t(byId[id].name) })) : t('components.workbench.Bench.slot')"
          @click="pour(i)"
        >
          <i class="liquid" aria-hidden="true" />
          <span v-if="id" :class="[byId[id].icon, byId[id].iconClass]" class="relative text-2xl" aria-hidden="true" />
          <span v-else class="i-carbon-add relative text-lg op-50" aria-hidden="true" />
        </button>
        <span class="i-carbon-arrow-right shrink-0 text-xl op-50" aria-hidden="true" />
        <div class="flask" :class="outcome?.kind">
          <span
            :key="outcome?.kind ?? 'idle'"
            :class="[result.icon, known || outcome?.kind === 'mush' ? result.iconClass : 'op-30']"
            class="text-4xl"
            aria-hidden="true"
          />
          <b v-if="!known && outcome?.kind !== 'mush'" class="absolute" aria-hidden="true">?</b>
        </div>
      </div>
      <div class="flex flex-col gap-2">
        <ul v-if="known" class="flex flex-col gap-1">
          <li v-for="need in needs" :key="need.id" class="row">
            <span :class="[byId[need.id].icon, byId[need.id].iconClass]" class="shrink-0 text-2xl" aria-hidden="true" />
            <span class="min-w-0 flex-1 text-xs">{{ t(byId[need.id].name) }}</span>
            <b class="tabular-nums" :class="need.have < need.need ? 'text-amber-400' : 'mint'">{{ need.have }} / {{ need.need }}</b>
          </li>
        </ul>

        <!-- Le stock en tableau : une colonne par stat, une ligne par palier. -->
        <div v-else-if="stats.length" class="stock" :style="{ '--stats': stats.length }">
          <span />
          <span v-for="stat in stats" :key="stat" class="truncate text-center text-[11px] font-bold">
            {{ t(`stores.autoPotion.stat.${stat}`) }}
          </span>
          <template v-for="(tier, i) in TIERS" :key="tier">
            <span class="truncate text-xs op-60">{{ t(`components.workbench.Bench.tiers.${['normal', 'super', 'hyper'][i]}`) }}</span>
            <button
              v-for="stat in stats"
              :key="stat"
              v-tooltip="t(byId[`${tier}${stat}-potion`].name)"
              type="button"
              class="potion"
              :disabled="mixing || left(`${tier}${stat}-potion`) <= 0 || slots.length >= 3"
              :aria-label="t(byId[`${tier}${stat}-potion`].name)"
              :data-potion="`${tier}${stat}-potion`"
              @click="put(`${tier}${stat}-potion`)"
            >
              <span :class="[byId[`${tier}${stat}-potion`].icon, byId[`${tier}${stat}-potion`].iconClass]" class="text-xl" aria-hidden="true" />
              <span class="text-[11px] leading-none tabular-nums">{{ left(`${tier}${stat}-potion`) }}</span>
            </button>
          </template>
        </div>
        <p v-else-if="!parts.length" class="text-center op-60">
          {{ t('components.workbench.Bench.noPotion') }}
        </p>
        <!-- Les chefs-d'œuvre repartent d'objets : ils ont leur propre rangée. -->
        <div v-if="!known && parts.length" class="flex flex-col gap-1" :class="{ 'order-first': recipe.grade }">
          <span class="text-xs op-60">{{ t('components.workbench.Bench.parts') }}</span>
          <div class="flex flex-wrap gap-1">
            <button
              v-for="id in parts"
              :key="id"
              v-tooltip="t(byId[id].name)"
              type="button"
              class="potion w-11"
              :disabled="mixing || left(id) <= 0 || slots.length >= 3"
              :aria-label="t(byId[id].name)"
              :data-potion="id"
              @click="put(id)"
            >
              <span :class="[byId[id].icon, byId[id].iconClass]" class="text-xl" aria-hidden="true" />
              <span class="text-[11px] leading-none tabular-nums">{{ left(id) }}</span>
            </button>
          </div>
        </div>
        <p v-if="known && !owned && worn" class="text-center text-xs op-70">
          {{ t('components.workbench.Bench.worn') }}
        </p>
      </div>
    </div>

    <WorkbenchBuyButton v-if="!owned && !mixing && (known ? !affordable : !hasStock)" class="shrink-0" />
    <button v-else-if="known" type="button" class="go" :disabled="owned || mixing" @click="attempt(recipe.ingredients)">
      {{ owned ? t('components.workbench.Bench.owned') : t('components.workbench.Bench.craft') }}
    </button>
    <button v-else type="button" class="go" :disabled="slots.length < 3 || mixing" @click="attempt(slots)">
      {{ slots.length < 3 && !mixing ? t('components.workbench.Bench.place', { n: 3 - slots.length }) : t('components.workbench.Bench.try') }}
    </button>
  </div>
</template>

<style scoped>
.screen {
  display: flex;
  flex: none;
  gap: 0.5rem;
  border-left: 3px solid var(--mint);
  border-radius: 0.5rem;
  background: #15282b;
  padding: 0.5rem 0.75rem;
}
.back {
  display: grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  flex: none;
  border-radius: 0.6rem;
  border: 1px solid rgb(255 255 255 / 0.2);
  cursor: pointer;
}
.machine {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border-radius: 0.75rem;
  background: #15282b;
  padding: 0.5rem;
}
.tube {
  position: relative;
  display: flex;
  width: 3rem;
  height: 3.75rem;
  flex: none;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 2px solid rgb(255 255 255 / 0.3);
  border-top-width: 4px;
  border-radius: 0.4rem 0.4rem 1.5rem 1.5rem;
  cursor: pointer;
}
.tube:not(.full) {
  border-style: dashed;
}
.tube.locked {
  cursor: default;
}
.liquid {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 0;
  background: currentColor;
  opacity: 0.28;
  transition: height 0.3s ease-out;
}
.full .liquid {
  height: 65%;
}
.flask {
  position: relative;
  display: grid;
  width: 4rem;
  height: 4rem;
  flex: none;
  place-items: center;
  border: 2px solid var(--mint);
  border-radius: 50%;
}
.flask b {
  font-size: 1.5rem;
}
.flask.crafted {
  background: rgb(124 242 200 / 0.18);
}
.flask.mush {
  border-color: #b98a52;
  background: rgb(185 138 82 / 0.2);
}
.flask.crafted > span,
.flask.mush > span {
  animation: pop 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.6);
}
.mixing .tube {
  animation: shake 0.3s linear infinite;
}
.mixing .tube .liquid {
  height: 0;
  transition-duration: 0.85s;
}
.mixing .flask {
  animation: brew 0.45s ease-in-out infinite;
}
.row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: 0.6rem;
  background: #15282b;
  padding: 0.4rem 0.6rem;
}
.mint {
  color: var(--mint);
}
.stock {
  display: grid;
  grid-template-columns: 2.75rem repeat(var(--stats), minmax(0, 1fr));
  align-items: center;
  gap: 0.25rem;
}
.potion {
  display: flex;
  height: 2.75rem;
  min-width: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.1rem;
  border-radius: 0.6rem;
  background: #15282b;
  cursor: pointer;
}
.potion:disabled {
  cursor: default;
  opacity: 0.35;
}
.go {
  width: 100%;
  min-height: 3rem;
  flex: none;
  border-radius: 0.75rem;
  background: var(--mint);
  color: #06201a;
  font-weight: 800;
  cursor: pointer;
}
.go:disabled {
  cursor: default;
  opacity: 0.4;
}
@keyframes shake {
  25% {
    transform: rotate(-7deg);
  }
  75% {
    transform: rotate(7deg);
  }
}
@keyframes brew {
  50% {
    transform: scale(1.1);
    background: rgb(124 242 200 / 0.25);
  }
}
@keyframes pop {
  from {
    transform: scale(0.1) rotate(-30deg);
  }
}
:global(html.reduce-motion .machine *) {
  animation: none !important;
  transition: none !important;
}
</style>
