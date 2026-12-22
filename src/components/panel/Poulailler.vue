<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import type { DexShlagemon } from '~/type/shlagemon'
import { eggTypeMap } from '~/constants/egg'
import { magalieBredouille } from '~/data/characters/magalie-bredouille'
import { allItems } from '~/data/items'
import { useAudioStore } from '~/stores/audio'
import { formatCountdown, INCUBATOR_SLOTS } from '~/utils/egg'
import { vibrate } from '~/utils/haptics'

/** === Stores ============================================================ */
const eggs = useEggStore()
const hatchModal = useEggHatchModalStore()
const panel = useMainPanelStore()
const { t, locale } = useI18n()

function onExit() {
  panel.showVillage()
}

function createIntro(next: () => void): DialogNode[] {
  return [
    {
      id: 'intro',
      text: t('components.panel.Poulailler.intro'),
      responses: [
        {
          label: t('components.ui.Infos.ok'),
          type: 'primary',
          action: next,
        },
      ],
    },
  ]
}

function createOutro(_result: string | undefined, exit: () => void): DialogNode[] {
  const key = eggs.incubator.length > 0
    ? 'running'
    : 'idle'
  return [
    {
      id: 'outro',
      text: t(`components.panel.Poulailler.outro.${key}`),
      responses: [
        {
          label: t('components.ui.Infos.ok'),
          type: 'valid',
          action: exit,
        },
      ],
    },
  ]
}

/** === Dimensions ======================================================= */
const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root)
/** Large : la boîte reste visible à droite ; sinon elle s'ouvre en tiroir. */
const wide = computed(() => width.value >= 704)

/** === État ============================================================== */
const boxOpen = ref(false)
const selectedId = ref<number | null>(null)

const isKnown = useKnownShlagemon()
const breedingEggs = useBreedingEggs()
const box = useEggBoxStore()
const boxCount = computed(() => {
  const common = Object.values(box.eggs).reduce((n, q) => n + (q ?? 0), 0)
  return common + breedingEggs.value.length
})

/** Œufs de l'incubateur dans l'ordre de pose (les places ne bougent pas). */
const slots = computed(() => {
  const now = eggs.now
  const list = eggs.incubator.slice(0, INCUBATOR_SLOTS).map((egg) => {
    const total = Math.max(1, egg.hatchesAt - egg.startedAt)
    const ready = egg.hatchesAt <= now
    const progress = ready
      ? 1
      : Math.min(1, Math.max(0, (now - egg.startedAt) / total))
    return {
      egg,
      ready,
      progress,
      seconds: Math.max(0, Math.ceil((egg.hatchesAt - now) / 1000)),
      name: egg.isBreeding && !isKnown(egg.base.id)
        ? t('common.eggUnknown') as string
        : egg.isBreeding
          ? t('common.eggOf', {
            name: t(egg.base.name),
          }) as string
          : eggName(egg.type),
    }
  })
  return Array.from({ length: INCUBATOR_SLOTS }, (_, i) => list[i] ?? null)
})

const used = computed(() => eggs.incubator.length)
const readySlots = computed(() => slots.value.filter(s => s?.ready))
const selected = computed(() => slots.value.find(s => s && s.egg.id === selectedId.value)
  ?? slots.value.find(s => s)
  ?? null)

const nextSeconds = computed(() => {
  const pending = slots.value.filter(s => s && !s.ready)
  return pending.length
    ? Math.min(...pending.map(s => s!.seconds))
    : 0
})
const hint = computed(() => {
  if (used.value === 0)
    return t('components.panel.Poulailler.hintEmpty') as string
  if (used.value >= INCUBATOR_SLOTS) {
    return readySlots.value.length
      ? t('components.panel.Poulailler.fullReady') as string
      : t('components.panel.Poulailler.fullNext', {
        time: formatCountdown(nextSeconds.value),
      }) as string
  }
  return t('components.panel.Poulailler.hintHeat') as string
})

/** Stade en toutes lettres, pour ne pas dépendre que de la couleur ou de la forme. */
function stageKey(s: { ready: boolean, progress: number }): string {
  if (s.ready)
    return 'ready'
  return s.progress > 0.75
    ? 'cracking'
    : s.progress > 0.45
      ? 'moving'
      : s.progress > 0.15
        ? 'warming'
        : 'cold'
}

const timeFormatter = computed(() => new Intl.DateTimeFormat(locale.value, { hour: '2-digit', minute: '2-digit' }))
const clock = (ms: number): string => timeFormatter.value.format(new Date(ms))

/** Nom de l'œuf commun d'un type (« Œuf de feu »), tel que dans l'inventaire. */
function eggName(type: string): string {
  const id = (Object.keys(eggTypeMap) as Array<keyof typeof eggTypeMap>).find(i => eggTypeMap[i] === type)
  const item = id
    ? allItems.find(i => i.id === id)
    : undefined
  return item
    ? t(item.name) as string
    : type
}

/** Le dernier œuf posé est sélectionné ; on referme le tiroir. */
watch(() => eggs.incubator.length, (n, old) => {
  if (n > old) {
    selectedId.value = eggs.incubator[n - 1]?.id ?? null
    boxOpen.value = false
  }
})

const EGG_HEX: Record<string, string> = {
  feu: '#f97316',
  eau: '#3b82f6',
  plante: '#22c55e',
  electrique: '#eab308',
  psy: '#ec4899',
}
function eggColor(type: string): string {
  return EGG_HEX[type] ?? '#9ca3af'
}

function openBox(): void {
  boxOpen.value = true
}
function onSlotClick(i: number): void {
  const s = slots.value[i]
  if (s)
    selectedId.value = s.egg.id
  else if (!wide.value)
    openBox()
}

/** === Fusion à confirmer ================================================= */
/** Œufs prêts dont l'espèce est déjà possédée : on demande avant de fusionner. */
const mergeQueue = ref<number[]>([])
const mergeTotal = ref(0)
/** Éclosions de la série en cours, présentées une fois la file vidée. */
let hatched: DexShlagemon[] = []

const mergeEgg = computed(() => eggs.incubator.find(e => e.id === mergeQueue.value[0]) ?? null)
const mergeOwned = computed(() => mergeEgg.value
  ? eggs.mergeTarget(mergeEgg.value.id)
  : null)

function collect(id: number): void {
  const mon = eggs.hatchEgg(id)
  if (mon && !hatched.some(m => m.id === mon.id))
    hatched.push(mon)
}

function showHatched(): void {
  if (mergeQueue.value.length || !hatched.length)
    return
  hatchModal.openMany(hatched)
  hatched = []
}

/** Fait éclore les œufs sans doublon, met les autres dans la file de confirmation. */
function hatch(...ids: number[]): void {
  for (const id of ids) {
    if (eggs.mergeTarget(id))
      mergeQueue.value.push(id)
    else
      collect(id)
  }
  mergeTotal.value = mergeQueue.value.length
  showHatched()
}

function answerMerge(accept: boolean): void {
  const id = mergeQueue.value[0]
  if (id === undefined)
    return
  if (accept)
    collect(id)
  mergeQueue.value.shift()
  showHatched()
}

/** === Éclosion par tapotements ========================================== */
const audio = useAudioStore()
const reducedMotion = useReducedMotion()
const taps = reactive<Record<number, number>>({})
const shakes = reactive<Record<number, number>>({})
const bursting = ref<number | null>(null)

/** 3 tapes pour un œuf ordinaire, jusqu'à 5 pour les plus rares. */
function tapsNeeded(rarity: number): number {
  return rarity > 80
    ? 5
    : rarity > 40
      ? 4
      : 3
}

function tapEgg(slot: NonNullable<(typeof slots.value)[number]>): void {
  const id = slot.egg.id
  if (bursting.value !== null)
    return
  taps[id] = (taps[id] ?? 0) + 1
  shakes[id] = (shakes[id] ?? 0) + 1
  const needed = tapsNeeded(slot.egg.rarity)
  if (taps[id] < needed) {
    vibrate(taps[id] >= needed - 1
      ? [18, 24, 18]
      : 12 + taps[id] * 4)
    audio.playSynthSfx('click', 'evolution')
    return
  }
  vibrate([40, 30, 60, 30, 120])
  audio.playSynthSfx('lootBurst', 'evolution')
  if (reducedMotion.value) {
    delete taps[id]
    hatch(id)
    return
  }
  bursting.value = id
  setTimeout(() => {
    bursting.value = null
    delete taps[id]
    hatch(id)
  }, 450)
}

function hatchAll(): void {
  hatch(...readySlots.value.map(s => s!.egg.id))
}
</script>

<template>
  <PanelPoiDialogFlow
    :title="t('components.panel.Poulailler.title')"
    :exit-text="t('components.panel.Poulailler.exit')"
    :character="magalieBredouille"
    :create-intro="createIntro"
    :create-outro="createOutro"
    :play-character-track="false"
    @exit="onExit"
  >
    <template #default>
      <div ref="root" class="henhouse relative h-full min-h-0 w-full flex-1 overflow-hidden" :class="wide ? 'henhouse--wide' : ''">
        <div class="henhouse__grid h-full gap-3 p-1">
          <!-- Incubateur -->
          <section class="min-h-0 flex flex-col gap-2" aria-labelledby="incubator-title">
            <header class="min-h-9 flex items-center gap-2">
              <h3 id="incubator-title" class="text-sm font-bold">
                {{ t('components.panel.Poulailler.incubator') }}
              </h3>
              <span class="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold tabular-nums dark:bg-gray-800">
                {{ t('components.panel.Poulailler.slots', { used, total: INCUBATOR_SLOTS }) }}
              </span>
              <UiButton
                v-if="readySlots.length > 1"
                class="ml-auto"
                variant="plain"
                tone="brand"
                size="sm"
                native-type="button"
                @click="hatchAll"
              >
                {{ t('components.panel.Poulailler.hatchAll', { count: readySlots.length }) }}
              </UiButton>
              <UiButton
                v-if="!wide"
                :class="readySlots.length > 1 ? '' : 'ml-auto'"
                variant="tonal"
                tone="neutral"
                size="sm"
                native-type="button"
                @click="openBox"
              >
                {{ t('components.panel.Poulailler.box') }} ({{ boxCount }})
              </UiButton>
            </header>

            <!-- Étagère -->
            <div class="shelf">
              <ul class="shelf__row">
                <li v-for="(slot, i) in slots" :key="slot ? slot.egg.id : `free-${i}`" class="shelf__cell">
                  <button
                    type="button"
                    class="shelf__slot"
                    :class="slot && slot.egg.id === selected?.egg.id ? 'shelf__slot--sel' : ''"
                    :disabled="!slot && wide"
                    :aria-pressed="slot ? slot.egg.id === selected?.egg.id : undefined"
                    :aria-label="slot ? (slot.ready ? t('components.panel.Poulailler.a11y.tapEgg', { name: slot.name, n: taps[slot.egg.id] ?? 0, total: tapsNeeded(slot.egg.rarity) }) : slot.name) : t('components.panel.Poulailler.a11y.freeSlot', { n: i + 1 })"
                    @click="slot?.ready ? (selectedId = slot.egg.id, tapEgg(slot)) : onSlotClick(i)"
                  >
                    <template v-if="slot">
                      <span
                        class="shelf__cone"
                        :style="{ background: `linear-gradient(${eggColor(slot.egg.type)}66, transparent)`, opacity: 0.2 + slot.progress * 0.8 }"
                      />
                      <span class="shelf__lamp" :style="{ background: eggColor(slot.egg.type), opacity: 0.35 + slot.progress * 0.65 }" />
                      <PoulaillerEggArt
                        :type="slot.egg.type"
                        :progress="slot.progress"
                        :ready="slot.ready"
                        :taps="taps[slot.egg.id] ?? 0"
                        :needed="tapsNeeded(slot.egg.rarity)"
                        :shake="shakes[slot.egg.id] ?? 0"
                        :bursting="bursting === slot.egg.id"
                        class="shelf__egg"
                      />
                    </template>
                    <template v-else>
                      <span class="shelf__lamp shelf__lamp--off" />
                      <span class="shelf__ghost" aria-hidden="true">
                        <span v-if="!wide" class="i-carbon:add text-xl" />
                      </span>
                    </template>
                  </button>
                </li>
              </ul>
              <div class="shelf__plank" aria-hidden="true" />
              <ul class="shelf__row shelf__row--times" aria-hidden="true">
                <li v-for="(slot, i) in slots" :key="`t-${i}`" class="shelf__cell">
                  <span class="shelf__time" :class="slot?.ready ? 'shelf__time--ready' : ''">
                    <template v-if="slot">
                      {{ slot.ready ? t('components.panel.Poulailler.readyShort') : formatCountdown(slot.seconds) }}
                    </template>
                    <template v-else>
                      {{ t('components.panel.Poulailler.free') }}
                    </template>
                  </span>
                </li>
              </ul>
            </div>

            <!-- Détail de l'œuf sélectionné -->
            <div class="detail" aria-live="polite">
              <template v-if="selected">
                <PoulaillerEggArt :type="selected.egg.type" :progress="selected.progress" :ready="selected.ready" :taps="taps[selected.egg.id] ?? 0" :needed="tapsNeeded(selected.egg.rarity)" class="h-11 shrink-0" />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5">
                    <span class="truncate text-sm font-bold">{{ selected.name }}</span>
                    <span v-if="selected.egg.isBreeding" class="tag-breeding">
                      {{ t('components.panel.Poulailler.breedingTag') }}
                    </span>
                  </div>
                  <div class="text-xs text-gray-600 dark:text-gray-300">
                    {{ t(`components.panel.Poulailler.stage.${stageKey(selected)}`) }}
                    <template v-if="!selected.ready">
                      · <span class="tabular-nums">{{ t('components.panel.Poulailler.hatchesAt', { time: clock(selected.egg.hatchesAt) }) }}</span>
                    </template>
                  </div>
                  <PoulaillerRarityPips :rarity="selected.egg.rarity" label class="mt-0.5 text-xs text-gray-600 dark:text-gray-300" />
                </div>
                <span v-if="selected.ready" class="tap-hint">
                  {{ t('components.panel.Poulailler.tapHint', { n: taps[selected.egg.id] ?? 0, total: tapsNeeded(selected.egg.rarity) }) }}
                </span>
              </template>
              <p v-else class="w-full text-center text-xs text-gray-600 dark:text-gray-300">
                {{ boxCount > 0 ? t('components.panel.Poulailler.emptySlotHint') : t('components.panel.Poulailler.emptySlotNoEgg') }}
              </p>
            </div>

            <p class="px-1 text-xs text-gray-600 dark:text-gray-300" role="status">
              {{ hint }}
            </p>
          </section>

          <!-- Boîte à œufs, colonne fixe sur grand écran -->
          <section
            v-if="wide"
            class="box-panel min-h-0 flex flex-col gap-2"
            aria-labelledby="box-title"
          >
            <header class="min-h-9 flex items-center gap-2">
              <h3 id="box-title" class="text-sm font-bold">
                {{ t('components.panel.Poulailler.box') }}
              </h3>
              <span class="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold tabular-nums dark:bg-gray-800">{{ boxCount }}</span>
            </header>
            <PoulaillerEggBox />
          </section>
        </div>

        <!-- Boîte à œufs en tiroir sur petit écran -->
        <template v-if="!wide">
          <div class="drawer-veil" :class="boxOpen ? 'drawer-veil--open' : ''" @click="boxOpen = false" />
          <section
            class="drawer"
            :class="boxOpen ? 'drawer--open' : ''"
            :inert="!boxOpen"
            role="dialog"
            :aria-label="t('components.panel.Poulailler.box')"
          >
            <header class="mb-2 min-h-9 flex items-center gap-2">
              <h3 class="text-sm font-bold">
                {{ t('components.panel.Poulailler.box') }}
              </h3>
              <span class="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold tabular-nums dark:bg-gray-800">{{ boxCount }}</span>
              <UiCloseButton class="ml-auto" :label="t('components.panel.Poulailler.close')" @click="boxOpen = false" />
            </header>
            <PoulaillerEggBox />
          </section>
        </template>
      </div>

      <!-- Modals -->
      <EggHatchModal />
      <EggMergeModal
        :egg="mergeEgg"
        :owned="mergeOwned"
        :current="mergeTotal - mergeQueue.length + 1"
        :total="mergeTotal"
        @accept="answerMerge(true)"
        @later="answerMerge(false)"
      />
      <EggMonsModal />
    </template>
  </PanelPoiDialogFlow>
</template>

<style scoped>
.henhouse {
  container-type: size;
  container-name: henhouse;
}
.henhouse__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
}
.henhouse--wide .henhouse__grid {
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
}
.box-panel {
  padding: 0.5rem;
  border-radius: 1rem;
  border: 1px solid rgb(229 231 235);
}
.dark .box-panel {
  border-color: rgb(55 65 81);
}
.shelf {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  max-height: 26rem;
  display: flex;
  flex-direction: column;
  justify-content: center;
  overflow: hidden;
  border-radius: 1rem;
  border: 1px solid rgb(229 231 235);
  background: rgb(243 244 246);
  padding: 0.75rem 0.5rem 0.75rem;
}
.dark .shelf {
  border-color: rgb(55 65 81);
  background: rgb(17 24 39);
}
.shelf__row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.25rem;
  align-items: end;
}
.shelf__cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  min-width: 0;
}
.shelf__slot {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  width: 100%;
  padding-bottom: 0;
}
.shelf__slot:disabled {
  cursor: default;
}
.shelf__slot--sel::after {
  content: '';
  position: absolute;
  left: 18%;
  right: 18%;
  bottom: -0.1875rem;
  height: 3px;
  border-radius: 3px;
  background: rgb(var(--brand-600));
}
.shelf__cone {
  position: absolute;
  top: 0;
  left: 50%;
  width: 100%;
  height: 100%;
  transform: translateX(-50%);
  clip-path: polygon(38% 0, 62% 0, 100% 100%, 0 100%);
  pointer-events: none;
  transition: opacity 1s linear;
}
.shelf__lamp {
  position: relative;
  z-index: 1;
  width: 2.25rem;
  height: 0.4375rem;
  margin-bottom: 1.5rem;
  border-radius: 9999px;
  transition: opacity 1s linear;
}
.shelf__lamp--off {
  background: rgb(209 213 219);
  opacity: 0.6;
}
.dark .shelf__lamp--off {
  background: rgb(55 65 81);
}
.shelf__egg {
  position: relative;
  z-index: 1;
  width: min(86%, 7.5rem);
  height: auto;
  margin-bottom: 0;
  color: rgb(17 24 39);
}
.dark .shelf__egg {
  color: rgb(243 244 246);
}
.shelf__ghost {
  display: grid;
  place-items: center;
  width: min(86%, 7.5rem);
  aspect-ratio: 100 / 108;
  margin-bottom: 0;
  border: 2px dashed rgb(209 213 219);
  border-radius: 50% 50% 50% 50% / 62% 62% 38% 38%;
  color: rgb(107 114 128);
}
.dark .shelf__ghost {
  border-color: rgb(75 85 99);
}
.shelf__row--times {
  padding-top: 0.375rem;
}
.shelf__time {
  font-size: 0.75rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: rgb(75 85 99);
}
.dark .shelf__time {
  color: rgb(156 163 175);
}
.shelf__time--ready {
  color: rgb(var(--brand-ink));
}
.shelf__plank {
  height: 0.625rem;
  margin: 0 -0.5rem;
  border-top: 1px solid rgb(229 231 235);
  background: rgb(229 231 235);
}
.dark .shelf__plank {
  border-color: rgb(55 65 81);
  background: rgb(31 41 55);
}
.tap-hint {
  flex-shrink: 0;
  font-size: 0.75rem;
  font-weight: 700;
  color: rgb(180 83 9);
  animation: tap-hint 1.6s ease-in-out infinite;
}
.dark .tap-hint {
  color: rgb(252 211 77);
}
@keyframes tap-hint {
  0%,
  100% {
    opacity: 0.6;
  }
  50% {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .tap-hint {
    animation: none;
  }
}
.detail {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 4.25rem;
  padding: 0.5rem 0.75rem;
  border-radius: 0.75rem;
  border: 1px solid rgb(229 231 235);
  background: white;
}
.dark .detail {
  border-color: rgb(55 65 81);
  background: rgb(31 41 55);
}
.tag-breeding {
  flex-shrink: 0;
  font-size: 0.625rem;
  font-weight: 800;
  text-transform: uppercase;
  border-radius: 0.25rem;
  padding: 0 0.375rem;
  background: rgb(252 231 243);
  color: rgb(190 24 93);
}
.dark .tag-breeding {
  background: rgb(131 24 67 / 0.5);
  color: rgb(249 168 212);
}
.drawer-veil {
  position: absolute;
  inset: 0;
  z-index: 4;
  background: rgb(0 0 0 / 0.45);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.2s;
}
.drawer-veil--open {
  opacity: 1;
  pointer-events: auto;
}
.drawer {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 5;
  display: flex;
  flex-direction: column;
  max-height: 78%;
  padding: 0.75rem;
  border-radius: 1rem 1rem 0 0;
  border-top: 1px solid rgb(229 231 235);
  background: white;
  transform: translateY(105%);
  transition: transform 0.25s;
  box-shadow: 0 -8px 24px rgb(0 0 0 / 0.2);
}
.dark .drawer {
  border-color: rgb(55 65 81);
  background: rgb(31 41 55);
}
.drawer--open {
  transform: none;
}
@media (prefers-reduced-motion: reduce) {
  .drawer,
  .drawer-veil,
  .shelf__cone,
  .shelf__lamp {
    transition: none;
  }
}
</style>
