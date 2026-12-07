<script setup lang="ts">
import type { SavageZoneId } from '~/type/zone'

const panel = useMainPanelStore()
const trainerBattle = useTrainerBattleStore()
const zone = useZoneStore()
const progress = useZoneProgressStore()
const dev = useDeveloperStore()
const game = useGameStore()
const mobile = useMobileTabStore()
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
  zone.setZone(zone.current.id)
  panel.showBattle()
  mobile.set('zones')
}
</script>

<template>
  <!-- Emplacement réservé : rien ne bouge quand l'état change. -->
  <div v-if="hasKing" class="king-slot flex shrink-0 items-center gap-1">
    <span
      v-if="state === 'defeated'"
      v-tooltip="tooltip"
      role="img"
      tabindex="0"
      class="king-done"
      :aria-label="label"
    >
      <span class="i-mdi:crown" aria-hidden="true" />
    </span>
    <UiButton
      v-else
      :key="state"
      v-tooltip="tooltip"
      :variant="state === 'ready' ? 'plain' : 'tonal'"
      :tone="state === 'ready' ? 'boss' : 'neutral'"
      size="sm"
      circle
      class="king-btn"
      :class="state === 'ready' ? 'king-ready' : 'king-locked'"
      :aria-label="label"
      :aria-disabled="state === 'locked' || undefined"
      @click="onClick"
      @contextmenu.prevent
    >
      <span class="i-game-icons:crossed-swords text-lg" aria-hidden="true" />
    </UiButton>
    <UiButton
      v-if="dev.debug"
      v-tooltip="t('components.battle.FightKingButton.debug.skip')"
      type="icon"
      size="sm"
      :aria-label="t('components.battle.FightKingButton.debug.skip')"
      @click="instantDefeatKing"
      @contextmenu.prevent
    >
      <div class="i-carbon-flash-filled" />
    </UiButton>
  </div>
</template>

<style scoped>
.king-slot {
  width: 36px;
  height: 36px;
}
.king-btn {
  position: relative;
  width: 36px;
  min-width: 36px;
  height: 36px;
  padding: 0;
}
/* Zone tactile de 44 px sans agrandir le visuel */
.king-btn::after {
  content: '';
  position: absolute;
  inset: -4px;
}
.king-locked {
  opacity: 0.55;
  filter: grayscale(1);
}
.king-ready {
  animation: king-halo 1.4s ease-out 1;
}
.king-done {
  display: inline-flex;
  width: 36px;
  height: 36px;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: var(--sc-glass-strong);
  color: var(--sc-crown);
  font-size: 20px;
}
@keyframes king-halo {
  0% {
    box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.7);
  }
  100% {
    box-shadow: 0 0 0 12px rgba(245, 158, 11, 0);
  }
}
</style>
