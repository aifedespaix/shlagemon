<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { isLevelTooLow, matchupKind, minLevelFor, pickBestTeam } from '~/utils/arenaMatchup'

/**
 * Préparation de l'équipe d'arène : le rang n affronte l'adversaire n.
 * Étroit (mobile) : une ligne par duel. Large : deux rosters face à face et
 * le duel sélectionné au centre. Dans les deux cas, ce sont les types
 * (pastilles rondes, avantage/désavantage) qui guident le choix.
 */
const emit = defineEmits<{
  (e: 'slot', index: number): void
  (e: 'auto'): void
  (e: 'fight'): void
  (e: 'quit'): void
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

function kind(i: number) {
  const ally = allies.value[i]
  return ally
    ? matchupKind(ally, foes.value[i])
    : null
}
const tally = computed(() => {
  const kinds = allies.value.map((_, i) => kind(i))
  return {
    good: kinds.filter(k => k === 'good').length,
    bad: kinds.filter(k => k === 'bad').length,
  }
})

function choose(i: number) {
  focus.value = i
  emit('slot', i)
}
</script>

<template>
  <div ref="root" class="builder">
    <div class="head">
      <div class="head-text">
        <h2>{{ t('components.arena.TeamBuilder.title') }}</h2>
        <p>{{ t('components.arena.TeamBuilder.hint') }}</p>
      </div>
      <div v-if="filled" class="tally" :aria-label="t('components.arena.TeamBuilder.tally', tally)">
        <span class="tally-good"><span class="i-carbon-caret-up" aria-hidden="true" />{{ tally.good }}</span>
        <span class="tally-bad"><span class="i-carbon-caret-down" aria-hidden="true" />{{ tally.bad }}</span>
      </div>
    </div>

    <!-- Étroit : une ligne par duel -->
    <ul v-if="!wide" class="duels tiny-scrollbar">
      <li v-for="(foe, i) in foes" :key="foe.id" class="duel" :class="{ 'is-focus': focus === i }">
        <span class="rank">{{ i + 1 }}</span>
        <ArenaCombatant :mon="foe" side="enemy" class="cell" />
        <div class="vs">
          <span class="vs-text">VS</span>
          <ArenaMatchupBadge v-if="kind(i)" :kind="kind(i)!" compact />
        </div>
        <div class="cell cell-ally">
          <ArenaCombatant v-if="allies[i]" :mon="allies[i]!" side="player">
            <template #aside>
              <UiButton class="aside" variant="ghost" tone="neutral" size="xs" @click="choose(i)">
                {{ t('components.arena.TeamBuilder.change') }}
              </UiButton>
            </template>
          </ArenaCombatant>
          <button v-else type="button" class="slot-empty text-blue-600 dark:text-blue-300" @click="choose(i)">
            <span class="i-carbon-add-large" aria-hidden="true" />
            {{ t('components.arena.TeamBuilder.choose') }}
          </button>
        </div>
      </li>
    </ul>

    <!-- Large : deux rosters et le duel au centre -->
    <div v-else class="wide tiny-scrollbar">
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
        <UiButton v-if="allies[focus]" variant="tonal" tone="brand" @click="choose(focus)">
          {{ t('components.arena.TeamBuilder.change') }}
        </UiButton>
      </div>

      <ul class="roster is-ally">
        <li v-for="(_, i) in foes" :key="i">
          <button
            type="button"
            class="token is-ally"
            :class="{ 'is-focus': focus === i, 'is-empty': !allies[i] }"
            :aria-label="allies[i] ? t(allies[i]!.base.name) : t('components.arena.TeamBuilder.choose')"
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
            <ArenaMatchupBadge v-if="kind(i)" :kind="kind(i)!" compact class="token-matchup ring-2 ring-white dark:ring-slate-900" />
          </button>
        </li>
      </ul>
    </div>

    <p v-if="blocker" class="blocker" role="status">
      <span class="i-carbon-warning-alt" aria-hidden="true" />{{ blocker }}
    </p>

    <div class="foot">
      <UiButton variant="outline" tone="neutral" size="sm" @click="emit('quit')">
        {{ t('components.arena.TeamBuilder.quit') }}
      </UiButton>
      <UiButton
        v-tooltip="t('components.arena.TeamBuilder.autoHint')"
        variant="tonal"
        tone="brand"
        size="sm"
        :disabled="!canAuto"
        @click="emit('auto')"
      >
        <span class="i-carbon-magic-wand" aria-hidden="true" />
        {{ t('components.arena.TeamBuilder.auto') }}
      </UiButton>
      <slot name="extra" />
      <span class="foot-count">{{ filled }}/{{ foes.length }}</span>
      <UiButton variant="plain" tone="boss" :disabled="!complete" @click="emit('fight')">
        {{ t('components.arena.TeamBuilder.fight') }}
      </UiButton>
    </div>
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
.tally-good {
  background: var(--sc-chip-new-bg, #dcfce7);
  color: var(--sc-chip-new-fg, #166534);
}
.tally-bad {
  background: var(--sc-stripe-red-a, #fee2e2);
  color: var(--sc-stripe-red-fg, #7f1d1d);
}
.tally span > span:first-child {
  font-size: 16px;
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
  padding: 8px 6px;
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
.cell-ally {
  display: flex;
  flex-direction: column;
  align-items: stretch;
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
.token-matchup {
  position: absolute;
  right: -8px;
  bottom: -8px;
  padding: 0 2px;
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
