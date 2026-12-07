<script setup lang="ts">
import type { DexShlagemon } from '~/type'
import { storeToRefs } from 'pinia'
import { allShlagemons } from '~/data/shlagemons'
import { useWildLevelStore } from '~/stores/wildLevel'
import { createDexShlagemon } from '~/utils/dexFactory'
import { pickByAlphabet } from '~/utils/spawn'

const dex = useShlagedexStore()
const zone = useZoneStore()
const zoneMaxLevel = computed(() =>
  zone.current.type === 'sauvage'
    ? zone.current.maxLevel
    : undefined,
)
const { selectedAt } = storeToRefs(zone)
const progress = useZoneProgressStore()
const multiExp = useMultiExpStore()
const events = useEventStore()
const game = useGameStore()
const audio = useAudioStore()
const battleStats = useBattleStatsStore()
const zoneMonsModal = useZoneMonsModalStore()
const wildLevel = useWildLevelStore()
const feedback = useBattleFeedbackStore()

const enemy = ref(null as DexShlagemon | null)
const { t } = useI18n()
const info = useZoneInfoStore()
const zoneName = computed(() => info.hasMultipleZones
  ? t(zone.current.name)
  : undefined)

function createEnemy(): DexShlagemon | null {
  const available = zone.current.shlagemons?.length ? zone.current.shlagemons : allShlagemons
  let pool = available
  const last = progress.lastEncounters[zone.current.id]
  if (last?.length >= 3 && last.every(id => id === last[0])) {
    const filtered = available.filter(b => b.id !== last[0])
    if (filtered.length)
      pool = filtered
  }
  const count = progress.getEncounterCount(zone.current.id)
  const base = pickByAlphabet(pool, count)
  progress.registerEncounter(zone.current.id, base.id)
  const min = Number(zone.current.minLevel ?? 1)
  const zoneMax = zoneMaxLevel.value ?? (min + 1)
  const max = Math.max(zoneMax - 1, min)
  const lvl = Math.floor(Math.random() * (max - min + 1)) + min
  const created = createDexShlagemon(base, false, lvl, wildLevel.highestWildLevel)
  if (created.isShiny)
    audio.playSfx('shiny')
  return created
}

function healShlagemon() {
  if (dex.activeShlagemon)
    dex.activeShlagemon.hpCurrent = dex.maxHp(dex.activeShlagemon)
}

async function startBattle() {
  healShlagemon()
  enemy.value = createEnemy()
}

onMounted(startBattle)

watch(
  () => dex.activeShlagemon,
  (mon, prev) => {
    if (mon && prev && prev.id !== mon.id)
      mon.hpCurrent = dex.maxHp(mon)
    if (mon && prev?.id !== mon?.id)
      startBattle()
  },
)

watch(
  selectedAt,
  () => {
    if (dex.activeShlagemon)
      dex.activeShlagemon.hpCurrent = dex.maxHp(dex.activeShlagemon)
    startBattle()
  },
)

const wins = computed(() => progress.getWins(zone.current.id))
const hasAllZoneMons = computed(() => {
  const list = zone.current.shlagemons
  if (!list?.length)
    return true
  return list.every(base => dex.shlagemons.some(mon => mon.base.id === base.id))
})

const captureTooltip = computed(() =>
  hasAllZoneMons.value
    ? t('components.battle.Main.captureTooltip.all')
    : t('components.battle.Main.captureTooltip.missing'),
)

const winTooltip = computed(() =>
  t('components.battle.Main.winTooltip', {
    n: wins.value.toLocaleString(),
  }),
)

async function handleEnd(result: 'win' | 'lose' | 'draw') {
  const defeated = enemy.value
  events.emit('battle:end')

  if (dex.activeShlagemon)
    dex.activeShlagemon.hpCurrent = dex.maxHp(dex.activeShlagemon)
  if (!defeated) {
    startBattle()
    return
  }
  if (result === 'win') {
    const stronger = defeated.lvl > (dex.activeShlagemon?.lvl || 0)
    progress.addWin(zone.current.id)
    const coinsBefore = game.shlagidolar
    game.addShlagidolar(zone.rewardMultiplier)
    notifyAchievement({ type: 'battle-win', stronger })
    feedback.pushReward(
      game.shlagidolar - coinsBefore,
      dex.activeShlagemon
        ? dex.effectiveXpGain(dex.activeShlagemon, dex.xpGainForLevel(defeated.lvl), zoneMaxLevel.value)
        : 0,
    )
    if (dex.activeShlagemon) {
      const xp = dex.xpGainForLevel(defeated.lvl)
      await dex.gainXp(dex.activeShlagemon, xp, undefined, undefined, zoneMaxLevel.value)
      await multiExp.distribute(xp, zoneMaxLevel.value)
    }
  }
  else if (result === 'lose') {
    battleStats.addLoss()
    notifyAchievement({ type: 'battle-loss' })
  }
  enemy.value = null
  startBattle()
}

function onCapture() {
  enemy.value = null
  startBattle()
}
</script>

<template>
  <div class="relative w-full flex flex-1 flex-col overflow-hidden p-1">
    <BattleRound
      v-if="dex.activeShlagemon && enemy"
      :player="dex.activeShlagemon"
      :enemy="enemy"
      @end="handleEnd"
      @capture="onCapture"
    >
      <template #header>
        <div class="rail">
          <button
            v-tooltip="captureTooltip"
            type="button"
            class="rail-dex"
            :aria-label="t('components.battle.Main.zoneMons')"
            @click="zoneMonsModal.open()"
          >
            <BallIcon class="h-5 w-5" :class="{ 'opacity-50': !hasAllZoneMons }" />
            <span v-if="hasAllZoneMons" class="rail-ok i-carbon-checkmark-filled" aria-hidden="true" />
          </button>
          <BattleHeader class="title-text" :zone-name="zoneName" />
          <div v-tooltip="winTooltip" class="rail-wins">
            <span class="i-carbon-trophy sc-crown" aria-hidden="true" />
            {{ wins.toLocaleString() }}
          </div>
        </div>
      </template>
      <BattleFightKingButton />
    </BattleRound>
    <ZoneMonsModal />
    <BattleCaptureLimitModal />
  </div>
</template>

<style scoped>
/* Rail unique : une seule surface de verre pour dex, titre et victoires. */
.rail {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 34px;
  margin: 6px 6px 0;
  padding: 0 10px;
  border-radius: 12px;
  background: var(--sc-glass);
  backdrop-filter: blur(8px);
  box-shadow: var(--sc-shadow);
  color: var(--sc-fg);
}
.rail .title-text {
  flex: 1;
  width: auto;
  min-width: 0;
  font-size: 12px;
  line-height: 1.15;
}
.rail :deep(.p-x-20) {
  padding-inline: 0;
}
.rail-dex {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
}
.rail-dex::after {
  content: '';
  position: absolute;
  inset: -8px;
}
.rail-dex:focus-visible {
  outline: 3px solid var(--sc-focus);
  border-radius: 8px;
}
.rail-ok {
  position: absolute;
  right: 0;
  bottom: 1px;
  font-size: 11px;
  color: #16a34a;
  background: #fff;
  border-radius: 50%;
}
.rail-wins {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.sc-crown {
  color: var(--sc-crown);
}
</style>
