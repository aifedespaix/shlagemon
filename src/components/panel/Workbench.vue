<script setup lang="ts">
import type { CraftOutcome } from '~/stores/workbench'
import type { DialogNode } from '~/type/dialog'
import type { Item } from '~/type/item'
import { elizabethHomeless } from '~/data/characters/elizabeth-homeless'
import { allItems } from '~/data/items'
import { recipeCost, recipes, SECRET_AFTER } from '~/data/workbench'

/**
 * « L'Établi », la caravane-laboratoire d'Elizabeth Homeless à Fiente-sur-Mer :
 * les énigmes à gauche, la machine à droite sur grand écran ; sur téléphone une
 * énigme touchée remplace la liste, sans fenêtre par-dessus.
 */
const panel = useMainPanelStore()
const inventory = useInventoryStore()
const workbench = useWorkbenchStore()
const { t } = useI18n()

const byId = Object.fromEntries((allItems as readonly Item[]).map(i => [i.id, i]))
const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root)
const wide = computed(() => width.value >= 640)

const tab = ref<'riddles' | 'melt'>('riddles')
const picked = ref<string | null>(null)
/** Sur grand écran la machine n'est jamais vide. */
const selected = computed(() => picked.value
  ?? (wide.value
    ? (recipes.find(r => !workbench.done(r.result)) ?? recipes[0]).result
    : null))
const outcome = ref<CraftOutcome | null>(null)

const QUIPS = 3
const welcome = 1 + Math.floor(Math.random() * QUIPS)
const mixing = ref(false)
const quip = computed(() => {
  if (mixing.value)
    return t('components.panel.Workbench.quips.mixing')
  if (outcome.value)
    return t(`components.panel.Workbench.quips.${outcome.value.kind}`)
  return t(`components.panel.Workbench.quips.welcome${welcome}`)
})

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

const groups = computed(() => (['gear', 'cocktail', 'master', 'secret'] as const)
  .filter(kind => kind !== 'secret' || secretsOpen.value)
  .map(kind => ({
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
      .filter(tile => (tile.recipe.grade ?? tile.recipe.kind) === kind),
  })))

function open(id: string | null) {
  picked.value = id
  outcome.value = null
}
function show(id: 'riddles' | 'melt') {
  tab.value = id
  outcome.value = null
}
/** Sur téléphone, la machine prend tout l'écran du lieu. */
const detail = computed(() => !wide.value && tab.value === 'riddles' && !!picked.value)
useBackLayer(() => open(null), detail)

const rulesOpen = ref(false)

function createIntro(next: () => void): DialogNode[] {
  return [1, 2, 3].map(step => ({
    id: `intro${step}`,
    text: t(`components.panel.Workbench.intro${step}`),
    responses: [
      {
        label: t(`components.panel.Workbench.answer${step}`),
        type: 'primary' as const,
        ...(step < 3
          ? { nextId: `intro${step + 1}` }
          : {
              action: () => {
                workbench.meet()
                next()
              },
            }),
      },
    ],
  }))
}
// L'histoire ne se raconte qu'à la première visite.
const intro = workbench.met
  ? undefined
  : createIntro
</script>

<template>
  <PanelPoiDialogFlow
    :title="t('components.panel.Workbench.title')"
    :character="elizabethHomeless"
    :create-intro="intro"
    :play-character-track="false"
    @exit="panel.showVillage()"
  >
    <div ref="root" class="lab dark mx-auto max-w-5xl min-h-0 w-full flex flex-1 flex-col gap-2 overflow-hidden rounded-2xl p-2 text-sm">
      <div v-if="!detail" class="flex shrink-0 items-center gap-2">
        <div class="avatar">
          <CharacterImage :id="elizabethHomeless.id" :alt="elizabethHomeless.name" class="object-cover object-top" />
        </div>
        <p class="bubble" role="status" aria-live="polite">
          <span class="sr-only">{{ elizabethHomeless.name }} :</span>
          {{ quip }}
        </p>
        <button type="button" class="help" :aria-label="t('components.panel.Workbench.rulesTitle')" @click="rulesOpen = true">
          ?
        </button>
      </div>

      <div v-if="!detail" class="tabs" role="tablist">
        <button
          v-for="id in (['riddles', 'melt'] as const)"
          :key="id"
          type="button"
          role="tab"
          :aria-selected="tab === id"
          @click="show(id)"
        >
          {{ t(`components.panel.Workbench.tabs.${id}`) }}
          <span v-if="id === 'riddles'" class="font-normal tabular-nums">{{ solved }}/{{ recipes.length }}</span>
        </button>
      </div>

      <div v-if="tab === 'riddles'" class="min-h-0 flex flex-1 gap-2">
        <div v-if="wide || !picked" class="tiny-scrollbar min-h-0 flex flex-col gap-2 overflow-y-auto" :class="wide ? 'w-48 shrink-0' : 'flex-1'">
          <section v-for="group in groups" :key="group.kind" class="flex flex-col gap-1">
            <h3 class="font-bold">
              {{ t(`components.panel.Workbench.groups.${group.kind}`) }}
            </h3>
            <div class="grid gap-2" :class="wide ? 'grid-cols-2' : 'grid-cols-2 min-[340px]:grid-cols-4'">
              <button
                v-for="tile in group.tiles"
                :key="tile.recipe.result"
                v-tooltip="tile.known ? t(tile.item.name) : t('components.panel.Workbench.riddle', { n: tile.number })"
                type="button"
                class="tile"
                :class="{ ready: tile.ready, current: selected === tile.recipe.result }"
                :data-recipe="tile.recipe.result"
                @click="open(tile.recipe.result)"
              >
                <span
                  :class="[tile.item.icon, tile.known ? tile.item.iconClass : 'op-35']"
                  class="text-3xl"
                  aria-hidden="true"
                />
                <span class="line-clamp-2 text-[11px] leading-tight">
                  {{ tile.known ? t(tile.item.name) : t('components.panel.Workbench.riddle', { n: tile.number }) }}
                </span>
                <span v-if="tile.done" class="i-carbon-checkmark-filled mint absolute right-1 top-1" :aria-label="t('components.panel.Workbench.solved')" />
                <span v-else-if="!tile.known" class="absolute right-1.5 top-0.5 font-bold op-50" aria-hidden="true">?</span>
              </button>
            </div>
          </section>
          <p v-if="!secretsOpen" class="secrets" data-test="secrets-locked">
            <span class="i-carbon-locked shrink-0" aria-hidden="true" />
            {{ t('components.panel.Workbench.secretLocked', { n: basics, total: SECRET_AFTER }) }}
          </p>
          <p class="mt-auto text-center text-xs op-60">
            {{ t('components.panel.Workbench.barTip') }}
          </p>
        </div>
        <WorkbenchBench
          v-if="selected && (wide || picked)"
          :key="selected"
          :recipe-id="selected"
          :back="!wide"
          class="min-w-0 flex-1"
          @back="open(null)"
          @mixing="mixing = $event; if ($event) { picked = selected; outcome = null }"
          @done="outcome = $event"
        />
      </div>

      <template v-else>
        <div class="tiny-scrollbar mx-auto max-w-xl min-h-0 w-full flex-1 overflow-y-auto">
          <WorkbenchMelt @mixing="mixing = $event; if ($event) outcome = null" @done="outcome = $event" />
        </div>
        <div class="mx-auto max-w-xl w-full shrink-0">
          <WorkbenchProgress v-if="mixing" :duration="900" />
          <WorkbenchOutcome v-else-if="outcome" :outcome="outcome" details />
        </div>
      </template>
    </div>

    <UiModal v-model="rulesOpen" :title="t('components.panel.Workbench.rulesTitle')" size="sm">
      <p class="text-sm">
        {{ t('components.panel.Workbench.rules') }}
      </p>
    </UiModal>
  </PanelPoiDialogFlow>
</template>

<style scoped>
/* La caravane est toujours dans le noir : un seul accent, le vert « start-up ». */
.lab {
  --mint: #7cf2c8;
  background: #0e1b1d;
  color: #e6f4f1;
}
.mint {
  color: var(--mint);
}
.avatar {
  width: 3rem;
  height: 3rem;
  flex: none;
  overflow: hidden;
  border-radius: 50%;
  border: 2px solid var(--mint);
  background: #15282b;
}
.bubble {
  flex: 1;
  min-width: 0;
  margin: 0;
  background: rgb(255 255 255 / 0.08);
  border-radius: 14px;
  padding: 0.45rem 0.75rem;
  font-size: 0.8rem;
  line-height: 1.3;
}
.help {
  width: 2.5rem;
  height: 2.5rem;
  flex: none;
  border-radius: 50%;
  border: 1px solid rgb(255 255 255 / 0.25);
  font-weight: 800;
  cursor: pointer;
}
.tabs {
  display: grid;
  flex: none;
  grid-template-columns: 1fr 1fr;
  gap: 0.25rem;
  border-radius: 0.75rem;
  background: #15282b;
  padding: 0.25rem;
}
.tabs button {
  min-height: 2.5rem;
  border-radius: 0.55rem;
  font-weight: 800;
  cursor: pointer;
}
.tabs button[aria-selected='true'] {
  background: var(--mint);
  color: #06201a;
}
.secrets {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  border: 1px dashed rgb(255 255 255 / 0.25);
  border-radius: 0.75rem;
  padding: 0.6rem;
  font-size: 0.75rem;
}
.tile {
  position: relative;
  display: flex;
  min-width: 0;
  min-height: 4.75rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  border: 2px solid transparent;
  border-radius: 0.75rem;
  background: #15282b;
  padding: 0.4rem 0.25rem;
  text-align: center;
  cursor: pointer;
}
.tile.ready {
  border-color: rgb(124 242 200 / 0.45);
}
.tile.current {
  border-color: var(--mint);
  background: #1c373a;
}
</style>
