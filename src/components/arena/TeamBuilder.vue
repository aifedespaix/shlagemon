<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { toast } from '~/modules/toast'
import { isLevelTooLow, matchupKind, minLevelFor, pickBestTeam } from '~/utils/arenaMatchup'

/**
 * Préparation de l'équipe d'arène : le rang n affronte l'adversaire n.
 * Étroit (mobile) : une ligne par duel. Large : deux rosters face à face et
 * le duel sélectionné au centre. Chaque duel montre son avantage de types et
 * son pronostic ; glisser un Shlagémon sur un autre rang les échange, et les
 * pronostics annoncent le résultat avant de lâcher.
 */
const emit = defineEmits<{
  (e: 'slot', index: number): void
  (e: 'auto'): void
  (e: 'order'): void
  (e: 'fight'): void
}>()

const arena = useArenaStore()
const dex = useShlagedexStore()
const busyIds = useBusyShlagemonIds()
const { t } = useI18n()

const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root)
const wide = computed(() => width.value >= 720)

const foes = computed(() => arena.lineupDex)
const allies = computed<(DexShlagemon | null)[]>(() =>
  arena.selections.map(id => dex.shlagemons.find(m => m.id === id) ?? null),
)
const focus = ref(0)
/** Alliés placés mais trop faibles pour leur cible (ex. niveau perdu, Défi plus haut). */
const tooLowIndex = computed(() => allies.value.findIndex((a, i) => !!a && isLevelTooLow(a, foes.value[i])))
const complete = computed(() => allies.value.length > 0 && allies.value.every(Boolean) && tooLowIndex.value === -1)
/** Meilleure équipe réalisable : permet de dire pourquoi un duel ne peut pas être garni. */
const feasible = computed(() => {
  const busy = new Set(busyIds.value)
  return pickBestTeam(dex.shlagemons.filter(m => !busy.has(m.id)), foes.value)
})
const canAuto = computed(() => feasible.value.some(Boolean))
/** Message de blocage clair quand le combat ne peut pas être lancé. */
const blocker = computed<string | null>(() => {
  if (complete.value || !foes.value.length)
    return null
  const bad = tooLowIndex.value
  if (bad !== -1) {
    return t('components.arena.TeamBuilder.tooLow', {
      name: t(allies.value[bad]!.base.name),
      n: bad + 1,
      level: minLevelFor(foes.value[bad]),
    })
  }
  const missing = feasible.value.findIndex((id, i) => !id && !allies.value[i])
  if (missing === -1)
    return null
  return t('components.arena.TeamBuilder.noCandidate', {
    n: missing + 1,
    level: minLevelFor(foes.value[missing]),
  })
})
const filled = computed(() => allies.value.filter(Boolean).length)

const list = ref<HTMLElement | null>(null)
const forecast = useArenaForecast()

function swapRefusal(from: number, to: number) {
  for (const [mon, rank] of [
    [allies.value[from], to],
    [allies.value[to], from],
  ] as const) {
    if (mon && isLevelTooLow(mon, foes.value[rank])) {
      return {
        name: t(mon.base.name),
        level: minLevelFor(foes.value[rank]),
        n: rank + 1,
      }
    }
  }
  return null
}

function swap(from: number, to: number) {
  if (!allies.value[from])
    return
  const refusal = swapRefusal(from, to)
  if (refusal) {
    toast.info(t('components.arena.TeamBuilder.swapTooLow', refusal), { category: 'combat', level: 0 })
    return
  }
  arena.swapPlayers(from, to)
  focus.value = to
}

const drag = useSlotDrag(root, list, { onDrop: swap })
const { from: dragFrom, over: dragOver, x: dragX, y: dragY } = drag
const dragged = computed(() => dragFrom.value === null
  ? null
  : allies.value[dragFrom.value])

/** Rang touché par l'échange en cours de glissement. */
function previewed(i: number) {
  const from = dragFrom.value
  const to = dragOver.value
  return from !== null && to !== null && from !== to && (i === from || i === to)
}
/** Allié qui occuperait ce rang si on lâchait maintenant. */
function allyAt(i: number) {
  if (!previewed(i))
    return allies.value[i]
  return allies.value[i === dragFrom.value
    ? dragOver.value!
    : dragFrom.value!]
}
const rows = computed(() => foes.value.map((foe, i) => {
  const ally = allyAt(i)
  return {
    preview: previewed(i),
    ally,
    refused: !!ally && isLevelTooLow(ally, foe),
    forecast: ally
      ? forecast(ally, foe)
      : null,
  }
}))

function nudge(i: number, step: -1 | 1) {
  const to = i + step
  if (to < 0 || to >= foes.value.length)
    return
  swap(i, to)
  nextTick(() => root.value?.querySelector<HTMLElement>(`[data-slot="${to}"] [data-drag]`)?.focus())
}

function kind(i: number) {
  const ally = allies.value[i]
  return ally
    ? matchupKind(ally, foes.value[i])
    : null
}
const verdicts = { win: 'i-carbon-checkmark', close: 'i-carbon-warning-alt', lose: 'i-carbon-close' } as const
const tally = computed(() => {
  const list = rows.value.map(row => row.refused ? 'lose' : row.forecast?.verdict)
  return {
    win: list.filter(v => v === 'win').length,
    close: list.filter(v => v === 'close').length,
    lose: list.filter(v => v === 'lose').length,
  }
})

function choose(i: number) {
  focus.value = i
  emit('slot', i)
}
</script>

<template>
  <div ref="root" class="builder" :class="{ 'is-dragging': dragFrom !== null }">
    <div class="head">
      <div class="head-text">
        <h2>{{ t('components.arena.TeamBuilder.title') }}</h2>
        <p>{{ t('components.arena.TeamBuilder.hint') }}</p>
      </div>
      <div v-if="filled" class="tally" :aria-label="t('components.arena.TeamBuilder.tally', tally)">
        <span v-for="(icon, verdict) in verdicts" v-show="tally[verdict]" :key="verdict" :class="`tally-${verdict}`">
          <span :class="icon" aria-hidden="true" />{{ tally[verdict] }}
        </span>
      </div>
    </div>

    <!-- Étroit : une ligne par duel -->
    <ul v-if="!wide" ref="list" class="duels tiny-scrollbar">
      <li
        v-for="(foe, i) in foes"
        :key="foe.id"
        class="duel"
        :data-slot="i"
        :class="{ 'is-source': dragFrom === i, 'is-over': dragFrom !== null && dragOver === i && dragFrom !== i }"
      >
        <span class="rank">{{ i + 1 }}</span>
        <ArenaTile :mon="foe" side="enemy" class="cell" />
        <div class="vs">
          <span class="vs-text">VS</span>
          <ArenaMatchupBadge v-if="kind(i)" :kind="kind(i)!" compact />
        </div>
        <div
          class="cell cell-ally"
          :class="{ 'is-grabbable': allies[i] }"
          @pointerdown="allies[i] && drag.start(i, $event)"
        >
          <button
            v-if="allies[i]"
            type="button"
            data-drag
            class="grip"
            :aria-label="t('components.arena.TeamBuilder.move', { name: t(allies[i]!.base.name) })"
            @pointerdown.stop="drag.start(i, $event, true)"
            @keydown.up.prevent="nudge(i, -1)"
            @keydown.down.prevent="nudge(i, 1)"
          >
            <span class="i-carbon-draggable" aria-hidden="true" />
          </button>
          <ArenaTile v-if="allies[i]" :mon="allies[i]!" side="player" @change="choose(i)" />
          <button v-else type="button" class="slot-empty text-blue-600 dark:text-blue-300" @click="choose(i)">
            <span class="i-carbon-add-large" aria-hidden="true" />
            {{ t('components.arena.TeamBuilder.choose') }}
          </button>
        </div>
        <ArenaForecast
          v-if="rows[i]?.forecast"
          class="row-forecast"
          :forecast="rows[i]!.forecast"
          :refused="rows[i]!.refused"
          :preview="rows[i]!.preview"
        />
      </li>
    </ul>

    <!-- Large : deux rosters et le duel au centre -->
    <div v-else ref="list" class="wide tiny-scrollbar">
      <ul class="roster is-foe">
        <li v-for="(foe, i) in foes" :key="foe.id">
          <button type="button" class="token is-foe" :class="{ 'is-focus': focus === i }" :aria-label="t(foe.base.name)" @click="focus = i">
            <ShlagemonImage :id="foe.base.id" :alt="t(foe.base.name)" :shiny="foe.isShiny" :ultra="foe.isUltra" class="token-img" />
            <span class="token-rank">{{ i + 1 }}</span>
          </button>
        </li>
      </ul>

      <div v-if="foes[focus]" class="center">
        <div class="center-title">
          {{ t('components.arena.TeamBuilder.duel', { n: focus + 1, total: foes.length }) }}
        </div>
        <ArenaCombatant :mon="foes[focus]" side="enemy" />
        <div class="center-vs">
          <span class="vs-text">VS</span>
          <ArenaMatchupBadge v-if="kind(focus)" :kind="kind(focus)!" />
        </div>
        <ArenaCombatant v-if="allies[focus]" :mon="allies[focus]!" side="player" />
        <button v-else type="button" class="slot-empty is-big text-blue-600 dark:text-blue-300" @click="choose(focus)">
          <span class="i-carbon-add-large" aria-hidden="true" />
          {{ t('components.arena.TeamBuilder.choose') }}
        </button>
        <ArenaForecast
          v-if="rows[focus]?.forecast"
          :forecast="rows[focus]!.forecast"
          :refused="rows[focus]!.refused"
          :preview="rows[focus]!.preview"
        />
        <UiButton v-if="allies[focus]" variant="tonal" tone="brand" @click="choose(focus)">
          {{ t('components.arena.TeamBuilder.change') }}
        </UiButton>
      </div>

      <ul class="roster is-ally">
        <li v-for="(_, i) in foes" :key="i">
          <button
            type="button"
            class="token is-ally"
            data-drag
            :data-slot="i"
            :class="{
              'is-focus': focus === i,
              'is-empty': !allies[i],
              'is-grabbable': allies[i],
              'is-source': dragFrom === i,
              'is-over': dragFrom !== null && dragOver === i && dragFrom !== i,
            }"
            :aria-label="allies[i] ? t(allies[i]!.base.name) : t('components.arena.TeamBuilder.choose')"
            @pointerdown="allies[i] && drag.start(i, $event)"
            @keydown.up.prevent="nudge(i, -1)"
            @keydown.down.prevent="nudge(i, 1)"
            @click="focus = i"
          >
            <ShlagemonImage
              v-if="allies[i]"
              :id="allies[i]!.base.id"
              :alt="t(allies[i]!.base.name)"
              :shiny="allies[i]!.isShiny" :ultra="allies[i]!.isUltra"
              class="token-img"
            />
            <span v-else class="i-carbon-add-large token-plus" aria-hidden="true" />
            <span class="token-rank">{{ i + 1 }}</span>
            <span
              v-if="rows[i]?.forecast"
              class="token-verdict ring-2 ring-white dark:ring-slate-900"
              :class="`tally-${rows[i]!.refused ? 'lose' : rows[i]!.forecast!.verdict}`"
              aria-hidden="true"
            >
              <span :class="verdicts[rows[i]!.refused ? 'lose' : rows[i]!.forecast!.verdict]" />
            </span>
          </button>
        </li>
      </ul>
    </div>

    <p v-if="blocker" class="blocker" role="status">
      <span class="i-carbon-warning-alt" aria-hidden="true" />{{ blocker }}
    </p>

    <div class="foot">
      <UiButton
        v-tooltip="t('components.arena.TeamBuilder.autoHint')"
        variant="tonal"
        tone="brand"
        size="sm"
        :type="wide ? 'default' : 'icon'"
        :aria-label="t('components.arena.TeamBuilder.auto')"
        :disabled="!canAuto"
        @click="emit('auto')"
      >
        <span class="i-carbon-magic-wand" aria-hidden="true" />
        <template v-if="wide">
          {{ t('components.arena.TeamBuilder.auto') }}
        </template>
      </UiButton>
      <UiButton
        v-tooltip="t('components.arena.TeamBuilder.orderHint')"
        variant="outline"
        tone="neutral"
        size="sm"
        :disabled="filled < 2"
        @click="emit('order')"
      >
        <span class="i-carbon-arrows-vertical" aria-hidden="true" />
        {{ t('components.arena.TeamBuilder.order') }}
      </UiButton>
      <slot name="extra" />
      <!-- Étroit : le bilan en haut suffit, la place va aux boutons. -->
      <span v-if="wide" class="foot-count">{{ filled }}/{{ foes.length }}</span>
      <UiButton class="ml-auto" variant="plain" tone="boss" :disabled="!complete" @click="emit('fight')">
        {{ t('components.arena.TeamBuilder.fight') }}
      </UiButton>
    </div>
    <Teleport to="body">
      <div v-if="dragged" class="drag-ghost" :style="{ transform: `translate(${dragX}px, ${dragY}px)` }" aria-hidden="true">
        <div class="ghost-card">
          <ShlagemonImage :id="dragged.base.id" :alt="t(dragged.base.name)" :shiny="dragged.isShiny" :ultra="dragged.isUltra" class="ghost-img" />
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.blocker {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0 12px 8px;
  padding: 8px 10px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 600;
  background: var(--sc-stripe-red-a, #fee2e2);
  color: var(--sc-stripe-red-fg, #7f1d1d);
}
.blocker > span:first-child {
  flex: none;
  margin-top: 1px;
  font-size: 16px;
}
.builder {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  min-height: 0;
}
.head {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 4px 12px 8px;
}
.head-text {
  flex: 1;
  min-width: 0;
}
h2 {
  font-size: 16px;
  font-weight: 800;
}
p {
  font-size: 12px;
  opacity: 0.7;
}
.tally {
  display: flex;
  gap: 4px;
}
.tally span {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 6px 0 2px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 800;
}
.tally-win {
  background: var(--sc-chip-new-bg, #dcfce7);
  color: var(--sc-chip-new-fg, #166534);
}
.tally-close {
  background: #fef3c7;
  color: #92400e;
}
.tally-lose {
  background: var(--sc-stripe-red-a, #fee2e2);
  color: var(--sc-stripe-red-fg, #7f1d1d);
}
.tally span > span:first-child {
  margin-right: 2px;
  font-size: 14px;
}
.tally span {
  padding-left: 4px;
}

/* ---- Étroit ---- */
.duels {
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 2px 12px 12px;
  list-style: none;
}
.duel {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr) 34px minmax(0, 1fr);
  gap: 6px;
  align-items: start;
  padding: 6px;
  border-radius: 12px;
  border: 1px solid rgb(148 163 184 / 0.35);
}
.rank {
  font-size: 12px;
  font-weight: 800;
  opacity: 0.6;
  text-align: center;
  padding-top: 8px;
}
.vs {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding-top: 8px;
}
.vs-text {
  font-size: 11px;
  font-weight: 800;
  opacity: 0.6;
}
.cell {
  min-width: 0;
}
.row-forecast {
  grid-column: 2 / -1;
}
.cell-ally {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  align-self: stretch;
}
.cell-ally > .slot-empty {
  flex: 1;
}
.is-grabbable {
  cursor: grab;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
}
.is-grabbable :deep(img) {
  -webkit-user-drag: none;
}
.is-dragging,
.is-dragging * {
  cursor: grabbing !important;
}
.grip {
  position: absolute;
  top: 2px;
  right: 2px;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  font-size: 20px;
  touch-action: none;
  cursor: grab;
}
.duel.is-source {
  opacity: 0.55;
  border-style: dashed;
}
.duel.is-over {
  border-color: rgb(var(--brand-solid));
  box-shadow: 0 0 0 2px rgb(var(--brand-solid));
  background: rgb(var(--brand-solid) / 0.08);
}
.token.is-source {
  opacity: 0.55;
}
.token.is-over {
  box-shadow: 0 0 0 4px rgb(var(--brand-solid));
}
.drag-ghost {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 1000;
  pointer-events: none;
}
/* Au-dessus du doigt : sinon on ne voit pas ce qu'on tient. */
.ghost-card {
  width: 72px;
  height: 72px;
  margin: -84px 0 0 -36px;
  padding: 4px;
  border-radius: 16px;
  border: 3px solid #3b82f6;
  background: rgb(255 255 255 / 0.95);
  box-shadow: 0 8px 20px rgb(0 0 0 / 0.3);
}
:global(html.dark .ghost-card) {
  background: rgb(15 23 42 / 0.95);
}
.ghost-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.slot-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 46px;
  border-radius: 12px;
  border: 2px dashed #3b82f6;
  background: repeating-linear-gradient(135deg, transparent 0 6px, rgb(59 130 246 / 0.1) 6px 12px);
  font-weight: 800;
  font-size: 13px;
  cursor: pointer;
}
.slot-empty.is-big {
  min-height: 92px;
  font-size: 15px;
}

/* ---- Large ---- */
.wide {
  flex: 1;
  min-height: 0;
  overflow: auto;
  display: grid;
  grid-template-columns: 72px minmax(0, 360px) 72px;
  justify-content: center;
  align-items: start;
  gap: 28px;
  padding: 8px 16px 16px;
}
.roster {
  display: flex;
  flex-direction: column;
  gap: 12px;
  list-style: none;
  align-items: center;
}
.token {
  position: relative;
  width: 64px;
  height: 64px;
  border-radius: 16px;
  border: 3px solid var(--edge);
  background: rgb(148 163 184 / 0.18);
  display: grid;
  place-items: center;
  cursor: pointer;
}
.token.is-foe {
  --edge: #ef4444;
}
.token.is-ally {
  --edge: #3b82f6;
}
.token.is-empty {
  border-style: dashed;
}
.token.is-focus {
  box-shadow: 0 0 0 3px rgb(var(--brand-solid));
}
.token-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.token-plus {
  font-size: 22px;
  color: #3b82f6;
}
.token-rank {
  position: absolute;
  top: -8px;
  left: -8px;
  min-width: 20px;
  height: 20px;
  padding: 0 4px;
  display: grid;
  place-items: center;
  border-radius: 99px;
  background: var(--edge);
  color: #fff;
  font-size: 11px;
  font-weight: 800;
}
.token-verdict {
  position: absolute;
  right: -8px;
  bottom: -8px;
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 99px;
  font-size: 14px;
}
.center {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.center-title {
  font-size: 12px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  opacity: 0.6;
  text-align: center;
}
.center-vs {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
}

/* ---- Pied ---- */
.foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid rgb(148 163 184 / 0.35);
}
.foot-count {
  margin-left: auto;
  font-size: 12px;
  font-weight: 700;
  opacity: 0.7;
}
</style>
