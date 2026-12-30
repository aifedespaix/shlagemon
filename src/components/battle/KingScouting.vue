<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import type { DifficultyLevel } from '~/utils/battleDifficulty'
import { rarityBoost } from '~/utils/dexFactory'
import { averageRarity, difficultyRank } from '~/utils/kingScouting'

/**
 * Scouting report shown before (and after losing) a zone king fight: the
 * king's exact team, the player's champion, a forecast of the whole fight
 * chained with one Shlagémon, what to fix first, a better fighter when there
 * is one, and a way to learn why rarity matters.
 */
const props = defineProps<{
  /** Opposing team, exactly as it will be fought, in order. */
  team: readonly DexShlagemon[]
  /** Team another fighter would face, when it depends on the fighter (rematches). */
  teamFor?: (mon: DexShlagemon) => readonly DexShlagemon[]
  /** Name of the trainer fielding the team. */
  trainerName: string
}>()

const { t, n } = useI18n()
const dex = useShlagedexStore()
const ui = useUIStore()
const guideOpen = ref(false)
const pickerOpen = ref(false)
const typeInfo = useTypeInfoModalStore()
const duo = useDuoPartnerStore()
const duoPickerOpen = ref(false)
const duoDisabledIds = computed(() => dex.shlagemons.filter(m => !duo.eligible.some(e => e.id === m.id)).map(m => m.id))

function showTypes(mon: DexShlagemon) {
  typeInfo.openForMon(mon.base.name, mon.base.types.map(x => x.id))
}

/**
 * On mobile the scene is short: the report starts folded into a one-line
 * summary so the fight buttons stay on screen.
 */
const expanded = ref(false)
const folded = computed(() => ui.isMobile && !expanded.value)
const detailsId = useId()

const player = computed(() => dex.activeShlagemon)
const teamRarity = computed(() => averageRarity(props.team))
const { report, candidate, estimate } = useKingScouting(() => props.team, mon => props.teamFor?.(mon) ?? props.team)
const candidateVerdict = computed(() => candidate.value
  ? t(`components.battle.KingScouting.verdict.${estimate(candidate.value).level}`)
  : '')

const verdictMeta: Record<DifficultyLevel, { icon: string, tone: string }> = {
  easy: { icon: 'i-carbon-checkmark-filled', tone: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300' },
  medium: { icon: 'i-carbon-checkmark-outline', tone: 'bg-lime-500/15 text-lime-800 dark:text-lime-300' },
  hard: { icon: 'i-carbon-scales', tone: 'bg-amber-500/18 text-amber-800 dark:text-amber-300' },
  dangerous: { icon: 'i-carbon-warning-alt-filled', tone: 'bg-orange-500/18 text-orange-800 dark:text-orange-300' },
  deadly: { icon: 'i-game-icons:skull-crossed-bones', tone: 'bg-red-500/18 text-red-800 dark:text-red-300' },
}

/** The fight is not won without tapping: point to what to fix. */
const struggling = computed(() => !!report.value && difficultyRank(report.value.level) >= difficultyRank('hard'))

const verdictText = computed(() => {
  const r = report.value
  if (!r)
    return null
  return {
    title: t(`components.battle.KingScouting.verdict.${r.level}`),
    text: struggling.value
      ? t(`components.battle.KingScouting.cause.${r.cause}`)
      : t(`components.battle.KingScouting.outlook.${r.level}`),
  }
})

function boost(rarity: number) {
  return n(rarityBoost(rarity), { maximumFractionDigits: 2 })
}

function monLabel(mon: DexShlagemon, index?: number) {
  const label = t('components.battle.KingScouting.monLabel', {
    name: t(mon.base.name),
    lvl: mon.lvl,
    rarity: mon.rarity,
  })
  const kit = kitText(mon)
  return index !== undefined && index === report.value?.fallsAt
    ? `${label}${kit} · ${t('components.battle.KingScouting.fallsHere')}`
    : `${label}${kit}`
}

/** Potions de l'adversaire, ajoutées à l'infobulle de sa tuile. */
function kitText(mon: DexShlagemon): string {
  const kit = mon.kit
  if (!kit)
    return ''
  const parts: string[] = []
  if (kit.buff)
    parts.push(t(`components.battle.KingScouting.kit.${kit.buff.type}`, { percent: kit.buff.percent }))
  if (kit.heals)
    parts.push(t('components.battle.KingScouting.kit.heal', { count: kit.heals, percent: kit.healPercent }))
  return ` · ${parts.join(', ')}`
}

function sendCandidate() {
  if (candidate.value)
    usePrincipalChangeStore().request(candidate.value)
}
</script>

<template>
  <section class="scouting w-full flex flex-col gap-1.5 rounded-xl p-2 text-left" :aria-label="t('components.battle.KingScouting.title')">
    <button
      v-if="ui.isMobile && report"
      type="button"
      class="summary flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs"
      :class="verdictMeta[report.level].tone"
      :aria-expanded="expanded"
      :aria-controls="detailsId"
      @click="expanded = !expanded"
    >
      <span :class="verdictMeta[report.level].icon" class="shrink-0 text-base" aria-hidden="true" />
      <strong class="min-w-0 flex-1 truncate">{{ verdictText?.title }}</strong>
      <span class="whitespace-nowrap tabular-nums">
        {{ t('components.battle.KingScouting.summary', { king: teamRarity, you: player?.rarity ?? 0 }) }}
      </span>
      <span class="i-carbon-chevron-down shrink-0 transition-transform" :class="{ 'rotate-180': expanded }" aria-hidden="true" />
    </button>

    <div v-show="!folded" :id="detailsId" class="flex flex-col gap-1.5">
      <div class="flex items-end gap-2">
        <!-- Équipe adverse -->
        <div class="min-w-0 flex flex-1 flex-col gap-1">
          <div class="flex flex-wrap items-baseline gap-x-2 text-xs">
            <span class="truncate font-semibold">{{ t('components.battle.KingScouting.team', { name: props.trainerName }) }}</span>
            <span class="whitespace-nowrap tabular-nums opacity-75">
              {{ t('components.battle.KingScouting.average', { rarity: teamRarity, x: boost(teamRarity) }) }}
            </span>
          </div>
          <ul class="flex flex-wrap gap-1.5">
            <li v-for="(mon, i) in props.team" :key="mon.id" class="contents">
              <button
                v-tooltip="monLabel(mon, i)"
                type="button"
                class="mon-tile mon-enemy mon-info"
                :class="{ 'mon-falls': i === report?.fallsAt }"
                :aria-label="`${monLabel(mon, i)} · ${t('components.battle.KingScouting.types')}`"
                :style="{ '--i': i }"
                @click="showTypes(mon)"
              >
                <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="h-full w-full object-contain" />
                <ShlagemonRarity :rarity="mon.rarity" small class="mon-rarity" />
                <span class="mon-level">{{ t('components.battle.KingScouting.level', { lvl: mon.lvl }) }}</span>
                <span v-if="mon.kit" class="mon-kit i-game-icons:magic-potion" aria-hidden="true" />
                <span v-if="i === report?.fallsAt" class="mon-skull i-game-icons:skull-crossed-bones" aria-hidden="true" />
                <span class="mon-hint i-carbon-information" aria-hidden="true" />
              </button>
            </li>
          </ul>
        </div>

        <span class="pb-4 text-xs font-black opacity-50" aria-hidden="true">VS</span>

        <!-- Champion du joueur -->
        <div v-if="player" class="flex flex-col items-center gap-1">
          <span class="whitespace-nowrap text-xs font-semibold">
            {{ t('components.battle.KingScouting.you', { x: boost(player.rarity) }) }}
          </span>
          <button
            v-tooltip="monLabel(player)"
            type="button"
            class="mon-tile mon-player mon-change"
            :aria-label="`${monLabel(player)} · ${t('components.battle.KingScouting.change')}`"
            @click="pickerOpen = true"
          >
            <ShlagemonImage :id="player.base.id" :alt="t(player.base.name)" :shiny="player.isShiny" :ultra="player.isUltra" class="h-full w-full object-contain" />
            <ShlagemonRarity :rarity="player.rarity" small class="mon-rarity" />
            <span class="mon-level">{{ t('components.battle.KingScouting.level', { lvl: player.lvl }) }}</span>
            <span class="mon-swap i-carbon-reset" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div v-if="duo.required && !duo.relayed" class="duo-box flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs">
        <button
          v-if="duo.partner"
          v-tooltip="t('components.battle.KingScouting.duoChange')"
          type="button"
          class="mon-tile mon-player mon-change"
          :aria-label="`${monLabel(duo.partner)} · ${t('components.battle.KingScouting.duoChange')}`"
          @click="duoPickerOpen = true"
        >
          <ShlagemonImage :id="duo.partner.base.id" :alt="t(duo.partner.base.name)" :shiny="duo.partner.isShiny" :ultra="duo.partner.isUltra" class="h-full w-full object-contain" />
          <ShlagemonRarity :rarity="duo.partner.rarity" small class="mon-rarity" />
          <span class="mon-level">{{ t('components.battle.KingScouting.level', { lvl: duo.partner.lvl }) }}</span>
          <span class="mon-swap i-carbon-reset" aria-hidden="true" />
        </button>
        <UiButton v-else variant="tonal" tone="brand" size="xs" :disabled="!duo.eligible.length" @click="duoPickerOpen = true">
          {{ t('components.battle.KingScouting.duoPick') }}
        </UiButton>
        <p class="min-w-0 flex-1" role="status">
          <strong>{{ t('components.battle.KingScouting.duoTitle') }}.</strong>
          {{ duo.partner || duo.eligible.length ? t('components.battle.KingScouting.duoHint', { lvl: duo.minLevel }) : t('components.battle.KingScouting.duoNone', { lvl: duo.minLevel }) }}
        </p>
      </div>

      <div
        v-if="report && verdictText"
        class="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs"
        :class="verdictMeta[report.level].tone"
      >
        <span v-if="!ui.isMobile" :class="verdictMeta[report.level].icon" class="shrink-0 text-base" aria-hidden="true" />
        <p class="min-w-0 flex-1" role="status">
          <strong v-if="!ui.isMobile">{{ verdictText.title }}.</strong>
          {{ verdictText.text }}
        </p>
        <button
          v-tooltip="t('components.battle.KingScouting.why')"
          type="button"
          class="help-btn"
          :aria-label="t('components.battle.KingScouting.why')"
          @click="guideOpen = true"
        >
          <span class="i-carbon-help text-base" aria-hidden="true" />
          <span class="font-semibold underline underline-offset-2 decoration-dotted">{{ t('components.battle.KingScouting.whyShort') }}</span>
        </button>
      </div>

      <div v-if="candidate" class="flex items-center gap-2 text-xs">
        <div class="h-7 w-7 shrink-0">
          <ShlagemonImage :id="candidate.base.id" :alt="t(candidate.base.name)" :shiny="candidate.isShiny" :ultra="candidate.isUltra" class="h-full w-full object-contain" />
        </div>
        <span class="min-w-0 flex-1">
          {{ t('components.battle.KingScouting.candidate', { name: t(candidate.base.name), lvl: candidate.lvl, rarity: candidate.rarity, verdict: candidateVerdict }) }}
        </span>
        <UiButton variant="tonal" tone="brand" size="xs" @click="sendCandidate">
          {{ t('components.battle.KingScouting.send') }}
        </UiButton>
      </div>
    </div>

    <ShlagemonSelectModal
      v-model="pickerOpen"
      :title="t('components.battle.KingScouting.changeTitle')"
      :locked="false"
      selects-active
    />

    <ShlagemonSelectModal
      v-model="duoPickerOpen"
      :title="t('components.battle.KingScouting.duoPick')"
      :disabled-ids="duoDisabledIds"
      :selected-ids="duo.partner ? [duo.partner.id] : []"
      @select="duo.setPartner"
    />

    <UiModal v-model="guideOpen" :title="t('components.battle.KingScouting.guideTitle')">
      <ShlagemonRarityGuide />
    </UiModal>
  </section>
</template>

<style scoped>
.scouting {
  background: rgba(148, 163, 184, 0.14);
  border: 1px solid rgba(148, 163, 184, 0.3);
}
.help-btn {
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.25rem;
  height: 1.75rem;
  padding: 0 0.4rem;
  border-radius: 9999px;
  white-space: nowrap;
  opacity: 0.85;
  transition:
    background-color 0.15s ease,
    opacity 0.15s ease;
}
.help-btn::after {
  content: '';
  position: absolute;
  inset: -8px;
}
.help-btn:hover {
  opacity: 1;
  background: rgba(0, 0, 0, 0.08);
}
.help-btn:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 1px;
}
.mon-tile {
  position: relative;
  width: 2.75rem;
  height: 2.75rem;
  padding: 2px;
  border-radius: 0.6rem;
  outline: none;
  animation: tile-in 0.35s ease-out both;
  animation-delay: calc(var(--i, 0) * 60ms);
}
.mon-tile:focus-visible {
  box-shadow: 0 0 0 3px rgb(59 130 246);
}
.mon-enemy {
  background: rgba(239, 68, 68, 0.16);
}
.mon-falls {
  box-shadow: inset 0 0 0 2px rgb(220 38 38);
}
.mon-skull {
  position: absolute;
  top: -4px;
  left: -4px;
  width: 1.1rem;
  height: 1.1rem;
  color: rgb(220 38 38);
  filter: drop-shadow(0 0 1px white);
}
.mon-info {
  cursor: pointer;
}
.mon-info:hover {
  background: rgba(239, 68, 68, 0.28);
}
.mon-kit {
  position: absolute;
  left: -3px;
  top: -3px;
  width: 1rem;
  height: 1rem;
  padding: 1px;
  border-radius: 9999px;
  color: white;
  background: rgb(219 39 119);
}
.mon-hint {
  position: absolute;
  right: 1px;
  bottom: 9px;
  width: 0.8rem;
  height: 0.8rem;
  opacity: 0.55;
}
.mon-player {
  background: rgba(59, 130, 246, 0.18);
}
.mon-change {
  cursor: pointer;
}
.mon-change:hover {
  background: rgba(59, 130, 246, 0.3);
}
.mon-swap {
  position: absolute;
  top: -4px;
  left: -4px;
  width: 1.1rem;
  height: 1.1rem;
  padding: 2px;
  border-radius: 9999px;
  color: white;
  background: rgb(37 99 235);
}
.mon-rarity {
  position: absolute;
  top: -4px;
  right: -4px;
  width: 1.25rem !important;
  height: 1.25rem !important;
  padding: 0 !important;
  font-size: 0.6rem;
  font-weight: 800;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
}
.mon-level {
  position: absolute;
  left: 50%;
  bottom: -3px;
  transform: translateX(-50%);
  padding: 0 4px;
  border-radius: 4px;
  font-size: 0.6rem;
  font-weight: 800;
  line-height: 1.1rem;
  white-space: nowrap;
  color: white;
  background: rgba(15, 23, 42, 0.75);
}
@keyframes tile-in {
  from {
    opacity: 0;
    transform: translateY(4px) scale(0.92);
  }
}
html.reduce-motion .mon-tile {
  animation: none;
}
.duo-box {
  background: rgba(124, 58, 237, 0.12);
}
</style>
