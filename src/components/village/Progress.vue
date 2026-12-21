<script setup lang="ts">
import type { VillageObjective } from '~/composables/useVillageProgress'
import { villageCompleteTier } from '~/data/lootbox/tiers'
import { toast } from '~/modules/toast'
import { openAction } from '~/utils/notificationActions'

/**
 * « Ton avancement ici » : what the player has done in this village and its
 * wild zone. Always folded on arrival: one line (global ring, summary, one dot
 * per goal). Unfolding shows a ring per goal that fills in a cascade, the
 * values counting up. The goal to do next is highlighted.
 */
const { t } = useI18n()
const { objectives, doneCount, percent, village, wild } = useVillageProgress()
const lootBox = useLootBoxStore()
const reduced = useReducedMotion()
const open = ref(false)
const detailId = useId()
const shortcut = useKingShortcutStore()
const progressStore = useZoneProgressStore()

/**
 * Goals with a clear destination are shortcuts: the king and the captures lead
 * to the wild zone (the king's dialog opens on arrival when it can be fought).
 */
function actionOf(o: VillageObjective): 'king' | 'wild' | null {
  if (o.done || o.locked || !wild.value)
    return null
  if (o.id === 'king') {
    return progressStore.canFightKing(wild.value.id)
      ? 'king'
      : 'wild'
  }
  return o.id === 'captures'
    ? 'wild'
    : null
}
function actionLabel(o: VillageObjective) {
  const kind = actionOf(o)
  return kind
    ? t(`components.village.Progress.go.${kind}`, {
        zone: t(wild.value!.name),
      })
    : ''
}
function go(o: VillageObjective) {
  const w = wild.value
  const kind = actionOf(o)
  if (!w || !kind || shortcut.blocked)
    return
  shortcut.goTo(w.id, { king: kind === 'king' })
}

const allDone = computed(() => objectives.value.length > 0 && doneCount.value === objectives.value.length)

/**
 * Village terminé : une boîte, une seule fois par village (clé unique). Aussi
 * donnée en rattrapage si le village était déjà fini avant cette récompense.
 */
function rewardComplete() {
  const v = village.value
  if (!v || !allDone.value || import.meta.env.SSR)
    return
  const tier = villageCompleteTier(wild.value?.maxLevel ?? v.minLevel)
  if (lootBox.grant(tier, 'village', `village:${v.id}`)) {
    toast.success(t('components.village.Progress.boxToast', {
      tier: t(`components.lootbox.tier.${tier}`),
    }), {
      category: 'money',
      level: 1,
      action: openAction('lootbox'),
    })
  }
}
watch([
  allDone,
  () => village.value?.id,
], rewardComplete, { immediate: true })

const next = computed(() => objectives.value.find(o => !o.done && !o.locked))

type State = 'done' | 'doing' | 'todo' | 'locked'
function stateOf(o: VillageObjective): State {
  if (o.done)
    return 'done'
  if (o.locked)
    return 'locked'
  return o.ratio > 0
    ? 'doing'
    : 'todo'
}
function stateLabel(s: State) {
  return t(`components.village.Progress.${s === 'doing'
    ? 'doing'
    : s === 'locked'
      ? 'locked'
      : s}`)
}
function valueOf(o: VillageObjective) {
  return o.locked
    ? t('components.village.Progress.lockedHint')
    : o.value
}
function altOf(o: VillageObjective) {
  return t('components.village.Progress.itemAlt', {
    label: o.label,
    value: valueOf(o),
    state: stateLabel(stateOf(o)),
  })
}

// Global ring (folded line) and goal rings (unfolded).
const SMALL = { size: 36, stroke: 4 }
const BIG = { size: 64, stroke: 6 }
const circ = (d: { size: number, stroke: number }) => 2 * Math.PI * ((d.size - d.stroke) / 2)
const bigC = circ(BIG)
const smallC = circ(SMALL)

// Animation clock: ms since the unfolding, driven by rAF.
const STAGGER = 90
const DUR = 800
const START = 120
const elapsed = ref(0)
let raf = 0
let t0 = 0
function stop() {
  if (raf)
    cancelAnimationFrame(raf)
  raf = 0
}
function play() {
  stop()
  if (reduced.value || import.meta.env.SSR) {
    elapsed.value = Number.POSITIVE_INFINITY
    return
  }
  elapsed.value = 0
  t0 = performance.now()
  const end = START + STAGGER * objectives.value.length + DUR + 400
  const tick = (now: number) => {
    elapsed.value = now - t0
    raf = elapsed.value < end
      ? requestAnimationFrame(tick)
      : 0
  }
  raf = requestAnimationFrame(tick)
}
function toggle() {
  open.value = !open.value
  if (open.value)
    play()
  else
    stop()
}
onBeforeUnmount(stop)

const ease = (p: number) => 1 - (1 - p) ** 3
function prog(i: number) {
  const p = (elapsed.value - START - i * STAGGER) / DUR
  return ease(Math.min(1, Math.max(0, p)))
}
function offset(o: VillageObjective, i: number) {
  return bigC * (1 - (o.locked ? 0 : o.ratio) * prog(i))
}
/** Counts the first integer of the value up (3/5 victoires, Palier 1/3…). */
function shownValue(o: VillageObjective, i: number) {
  const v = valueOf(o)
  if (o.locked)
    return v
  const p = prog(i)
  return p >= 1
    ? v
    : v.replace(/\d+/, m => String(Math.round(Number(m) * p)))
}
const popped = (i: number) => elapsed.value >= START + i * STAGGER + DUR * 0.85
</script>

<template>
  <section
    v-if="objectives.length"
    class="village-progress rounded-2xl px-3 py-2"
    :class="{ 'is-open': open, 'is-complete': allDone }"
    :aria-label="t('components.village.Progress.title')"
  >
    <button
      type="button"
      class="vp-head w-full flex items-center gap-3 rounded-xl text-left"
      :aria-expanded="open"
      :aria-controls="detailId"
      :aria-label="open ? t('components.village.Progress.hideDetail') : t('components.village.Progress.showDetail')"
      @click="toggle"
    >
      <span class="relative h-9 w-9 flex-none" role="img" :aria-label="t('components.village.Progress.globalAlt', { percent })">
        <svg :width="SMALL.size" :height="SMALL.size" :viewBox="`0 0 ${SMALL.size} ${SMALL.size}`" aria-hidden="true">
          <circle class="vp-track" :cx="SMALL.size / 2" :cy="SMALL.size / 2" :r="(SMALL.size - SMALL.stroke) / 2" :stroke-width="SMALL.stroke" />
          <circle
            class="vp-fg" :class="allDone ? 'is-done' : 'is-doing'"
            :cx="SMALL.size / 2" :cy="SMALL.size / 2" :r="(SMALL.size - SMALL.stroke) / 2" :stroke-width="SMALL.stroke"
            :stroke-dasharray="smallC" :stroke-dashoffset="smallC * (1 - percent / 100)"
          />
        </svg>
        <span class="absolute inset-0 flex items-center justify-center text-[10px] font-bold tabular-nums">
          <span v-if="allDone" class="i-carbon:checkmark h-4 w-4 text-emerald-500" />
          <template v-else>{{ percent }}%</template>
        </span>
      </span>
      <span class="min-w-0 flex-1">
        <span class="block truncate text-sm font-bold">{{ allDone ? t('components.village.Progress.complete') : t('components.village.Progress.title') }}</span>
        <span class="block truncate text-xs opacity-70">{{ allDone ? t('components.village.Progress.completeSub') : t('components.village.Progress.summary', { done: doneCount, total: objectives.length }, doneCount) }}</span>
      </span>
      <span v-if="!allDone" class="flex flex-none items-center gap-1.5" aria-hidden="true">
        <span class="hidden items-center gap-1.5 sm:flex">
          <i
            v-for="o in objectives" :key="o.id"
            class="vp-dot" :class="[`is-${stateOf(o)}`, { 'is-next': o === next }]"
          />
        </span>
        <span class="text-xs tabular-nums opacity-70 sm:hidden">{{ doneCount }}/{{ objectives.length }}</span>
      </span>
      <span class="i-carbon:chevron-down h-4 w-4 flex-none opacity-70 transition-transform duration-200" :class="{ 'rotate-180': open }" aria-hidden="true" />
    </button>

    <div class="vp-fold" :class="{ 'is-open': open }">
      <div :id="detailId" class="min-h-0 overflow-hidden" :inert="!open">
        <ul class="vp-grid m-0 list-none p-0 pb-1 pt-4">
          <li v-for="(o, i) in objectives" :key="o.id" class="vp-cell">
            <component
              :is="actionOf(o) ? 'button' : 'div'"
              v-tooltip="actionOf(o) ? (shortcut.blocked ? t('components.village.Progress.go.blocked') : actionLabel(o)) : undefined"
              class="vp-tile" :class="[`is-${stateOf(o)}`, { 'is-next': o === next, 'is-action': actionOf(o), 'is-blocked': actionOf(o) && shortcut.blocked }]"
              v-bind="actionOf(o)
                ? { 'type': 'button', 'aria-label': `${altOf(o)}. ${actionLabel(o)}`, 'aria-disabled': shortcut.blocked || undefined }
                : { 'role': 'img', 'aria-label': altOf(o) }"
              @click="actionOf(o) && go(o)"
            >
              <span v-if="o === next" class="vp-tag">{{ t('components.village.Progress.next') }}</span>
              <span class="relative h-16 w-16">
                <svg :width="BIG.size" :height="BIG.size" :viewBox="`0 0 ${BIG.size} ${BIG.size}`" aria-hidden="true">
                  <circle class="vp-track" :class="{ 'is-dashed': o.locked }" :cx="BIG.size / 2" :cy="BIG.size / 2" :r="(BIG.size - BIG.stroke) / 2" :stroke-width="BIG.stroke" />
                  <circle
                    class="vp-fg" :class="o.done ? 'is-done' : 'is-doing'"
                    :cx="BIG.size / 2" :cy="BIG.size / 2" :r="(BIG.size - BIG.stroke) / 2" :stroke-width="BIG.stroke"
                    :stroke-dasharray="bigC" :stroke-dashoffset="open ? offset(o, i) : bigC"
                  />
                </svg>
                <span class="absolute inset-0 flex items-center justify-center" aria-hidden="true">
                  <span v-if="o.locked" class="i-carbon:locked h-6 w-6 opacity-60" />
                  <span v-else :class="[o.icon, o.done ? 'text-emerald-500' : o.ratio > 0 ? 'text-brand-500' : 'opacity-60']" class="h-6 w-6" />
                </span>
                <span v-if="o.done && open && popped(i)" class="vp-check" aria-hidden="true"><span class="i-carbon:checkmark h-3 w-3" /></span>
              </span>
              <span class="vp-label">{{ o.label }}</span>
              <span class="vp-value tabular-nums">{{ shownValue(o, i) }}</span>
              <span v-if="actionOf(o)" class="vp-go" aria-hidden="true">
                {{ t(`components.village.Progress.goShort.${actionOf(o)}`) }}
                <span class="i-carbon:arrow-right h-3 w-3" />
              </span>
            </component>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
.village-progress {
  background: rgb(var(--brand-500) / 0.06);
  border: 1px solid rgb(var(--brand-500) / 0.18);
}
.village-progress.is-complete {
  background: rgb(16 185 129 / 0.06);
  border-color: rgb(16 185 129 / 0.25);
}
.vp-head {
  min-height: 44px;
}
.vp-head:focus-visible {
  outline: 2px solid rgb(var(--brand-500));
  outline-offset: 2px;
}
.vp-track {
  fill: none;
  stroke: rgb(148 163 184 / 0.28);
}
.vp-track.is-dashed {
  stroke-dasharray: 3 4;
}
.vp-fg {
  fill: none;
  stroke-linecap: round;
  transform: rotate(-90deg);
  transform-origin: 50% 50%;
}
.vp-fg.is-doing {
  stroke: rgb(var(--brand-500));
}
.vp-fg.is-done {
  stroke: rgb(16 185 129);
}
.vp-dot {
  width: 9px;
  height: 9px;
  border-radius: 9999px;
  background: rgb(148 163 184 / 0.4);
}
.vp-dot.is-done {
  background: rgb(16 185 129);
}
.vp-dot.is-doing {
  background: rgb(var(--brand-500));
}
.vp-dot.is-locked {
  background: transparent;
  border: 1.5px dashed rgb(148 163 184 / 0.8);
}
.vp-dot.is-next {
  box-shadow:
    0 0 0 2px var(--vp-ring-gap, rgb(255 255 255)),
    0 0 0 3.5px rgb(var(--brand-500));
}
.dark .vp-dot.is-next {
  --vp-ring-gap: rgb(17 24 39);
}
.vp-fold {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.35s ease;
}
.vp-fold.is-open {
  grid-template-rows: 1fr;
}
.vp-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(92px, 1fr));
  gap: 8px;
}
.vp-cell {
  display: flex;
}
.vp-tile {
  width: 100%;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 4px 8px;
  border-radius: 12px;
  text-align: center;
}
.vp-tile.is-next {
  background: rgb(var(--brand-500) / 0.1);
  outline: 1.5px solid rgb(var(--brand-500) / 0.5);
}
.vp-tile.is-action {
  cursor: pointer;
  border: 1px solid rgb(var(--brand-500) / 0.3);
  transition: background-color 0.15s;
}
.vp-tile.is-action:hover {
  background: rgb(var(--brand-500) / 0.12);
}
.vp-tile.is-action:focus-visible {
  outline: 2px solid rgb(var(--brand-500));
  outline-offset: 2px;
}
.vp-tile.is-blocked {
  cursor: not-allowed;
  opacity: 0.7;
}
.vp-go {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  font-weight: 700;
  color: rgb(var(--brand-500));
}
.vp-tile.is-locked {
  opacity: 0.55;
}
.vp-tag {
  position: absolute;
  top: -8px;
  padding: 1px 7px;
  border-radius: 9999px;
  background: rgb(var(--brand-500) / 0.15);
  color: rgb(var(--brand-500));
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.vp-label {
  font-size: 12px;
  font-weight: 600;
  line-height: 1.2;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.vp-value {
  font-size: 11.5px;
  opacity: 0.7;
}
.vp-tile.is-done .vp-value {
  color: rgb(5 150 105);
  opacity: 1;
  font-weight: 600;
}
.dark .vp-tile.is-done .vp-value {
  color: rgb(52 211 153);
}
.vp-check {
  position: absolute;
  right: -4px;
  bottom: -2px;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 9999px;
  background: rgb(16 185 129);
  color: #fff;
  animation: vp-pop 0.45s cubic-bezier(0.3, 1.6, 0.5, 1) both;
}
@keyframes vp-pop {
  from {
    transform: scale(0);
  }
  to {
    transform: scale(1);
  }
}
@media (prefers-reduced-motion: reduce) {
  .vp-fold {
    transition: none;
  }
  .vp-check {
    animation: none;
  }
}
</style>
