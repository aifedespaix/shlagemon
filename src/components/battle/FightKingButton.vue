<script setup lang="ts">
import type { SavageZoneId } from '~/type/zone'

const panel = useMainPanelStore()
const trainerBattle = useTrainerBattleStore()
const zone = useZoneStore()
const progress = useZoneProgressStore()
const dev = useDeveloperStore()
const game = useGameStore()
const layout = useLayoutStore()
const { t } = useI18n()
const hint = ref(false)
let hintTimer: ReturnType<typeof setTimeout> | undefined

const currentKing = computed(() => zone.getKing(zone.current.id as SavageZoneId))
const kingLabel = computed(() =>
  currentKing.value?.character.gender === 'female'
    ? t('components.battle.FightKingButton.female')
    : t('components.battle.FightKingButton.male'),
)

const zoneId = computed(() => zone.current.id)
const hasKing = computed(() => !!currentKing.value)
const defeated = computed(() => progress.isKingDefeated(zoneId.value))
const ready = computed(() => progress.canFightKing(zoneId.value))
const remaining = computed(() => Math.max(0, progress.fightsBeforeKing - progress.getWins(zoneId.value)))
const done = computed(() => Math.min(progress.getWins(zoneId.value), progress.fightsBeforeKing))
const total = computed(() => progress.fightsBeforeKing)
const percent = computed(() => total.value > 0
  ? done.value / total.value * 100
  : 0)
const state = computed<'locked' | 'ready' | 'defeated'>(() => defeated.value
  ? 'defeated'
  : ready.value ? 'ready' : 'locked')

const label = computed(() => {
  if (state.value === 'defeated') {
    return currentKing.value?.character.gender === 'female'
      ? t('components.battle.FightKingButton.defeatedFemale')
      : t('components.battle.FightKingButton.defeatedMale')
  }
  if (state.value === 'locked')
    return t('components.battle.FightKingButton.locked', { n: remaining.value, label: kingLabel.value }, remaining.value)
  return t('components.battle.FightKingButton.zoneChallenge', { label: kingLabel.value })
})

const tooltip = computed(() => ({
  content: label.value,
  shown: hint.value || undefined,
  triggers: ['hover', 'focus'],
  autoHide: false,
}))

function showHint() {
  hint.value = true
  clearTimeout(hintTimer)
  hintTimer = setTimeout(() => (hint.value = false), 3000)
}

function onClick() {
  if (state.value === 'locked')
    showHint()
  else if (state.value === 'ready')
    fightKing()
}

onBeforeUnmount(() => clearTimeout(hintTimer))

function fightKing() {
  const trainer = currentKing.value
  if (!trainer)
    return
  trainerBattle.setQueue([trainer])
  panel.showTrainerBattle()
}

function instantDefeatKing() {
  const trainer = currentKing.value
  if (!trainer)
    return
  progress.defeatKing(zone.current.id)
  notifyAchievement({ type: 'king-defeated' })
  if (trainer.reward)
    game.addShlagidiamond(trainer.reward)
  if (zone.current.type === 'sauvage')
    useLootBoxStore().grantKing(zone.current.id, zone.current.maxLevel)
  zone.setZone(zone.current.id)
  panel.showBattle()
  layout.openMap()
}
</script>

<template>
  <!-- Onglet collé au coin bas-gauche de la scène, même langage que le sceau de niveau. -->
  <div v-if="hasKing" class="king-slot">
    <UiButton
      v-if="dev.debug"
      v-tooltip="t('components.battle.FightKingButton.debug.skip')"
      type="icon"
      size="sm"
      class="king-debug"
      :aria-label="t('components.battle.FightKingButton.debug.skip')"
      @click="instantDefeatKing"
      @contextmenu.prevent
    >
      <div class="i-carbon-flash-filled" />
    </UiButton>
    <span
      v-if="state === 'defeated'"
      v-tooltip="tooltip"
      role="img"
      tabindex="0"
      class="king-tab king-done"
      :aria-label="label"
    >
      <span class="i-mdi:crown" aria-hidden="true" />
    </span>
    <button
      v-else
      :key="state"
      v-tooltip="tooltip"
      type="button"
      class="king-tab"
      :class="state === 'ready' ? 'king-ready' : 'king-locked'"
      :aria-label="label"
      :aria-disabled="state === 'locked' || undefined"
      @click="onClick"
      @contextmenu.prevent
    >
      <span class="i-game-icons:crossed-swords king-icon" aria-hidden="true" />
      <template v-if="state === 'locked'">
        <span class="king-count">{{ done }}/{{ total }}</span>
        <span class="king-bar" aria-hidden="true"><i :style="{ width: `${percent}%` }" /></span>
      </template>
    </button>
  </div>
</template>

<style scoped>
.king-slot {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}
.king-debug {
  margin-left: 6px;
}
.king-tab {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 38px;
  min-width: 38px;
  padding: 0 10px;
  border-radius: 12px;
  background-color: var(--sc-glass);
  backdrop-filter: blur(8px);
  box-shadow: var(--sc-shadow);
  color: var(--sc-fg);
  font-size: 11px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
/* Zone tactile de 44 px sans agrandir le visuel */
.king-tab::after {
  content: '';
  position: absolute;
  inset: -3px;
}
.king-icon {
  font-size: 20px;
}
.king-locked {
  cursor: help;
  opacity: 0.7;
  filter: grayscale(1);
}
.king-bar {
  position: absolute;
  inset: auto 0 0 0;
  height: 3px;
  background: rgba(100, 116, 139, 0.35);
}
.king-bar i {
  display: block;
  height: 100%;
  background: var(--sc-crown);
}
.king-ready {
  color: var(--sc-boss, #d97706);
  cursor: pointer;
  /* Éclat discret : un balayage de lumière toutes les 3,4 s. */
  background-image: linear-gradient(100deg, transparent 38%, rgba(251, 191, 36, 0.7) 50%, transparent 62%);
  background-size: 300% 100%;
  background-repeat: no-repeat;
  animation: king-shine 3.4s ease-in-out infinite;
}
.king-ready .king-icon {
  animation: king-tilt 3.4s ease-in-out infinite;
}
.king-ready:focus-visible,
.king-locked:focus-visible,
.king-done:focus-visible {
  outline: 3px solid var(--sc-focus);
  outline-offset: -3px;
}
.king-done {
  color: var(--sc-crown);
  font-size: 20px;
}
@keyframes king-shine {
  0%,
  55% {
    background-position: 110% 0;
  }
  100% {
    background-position: -10% 0;
  }
}
@keyframes king-tilt {
  0%,
  55%,
  100% {
    transform: rotate(0);
  }
  65% {
    transform: rotate(-12deg);
  }
  75% {
    transform: rotate(10deg);
  }
  85% {
    transform: rotate(0);
  }
}
@media (prefers-reduced-motion: reduce) {
  .king-ready,
  .king-ready .king-icon {
    animation: none;
  }
}
</style>
