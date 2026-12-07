<script setup lang="ts">
import type { DexShlagemon } from '~/type'
import type { SavageZoneId } from '~/type/zone'
import { storeToRefs } from 'pinia'
import { multiExp } from '~/data/items'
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
const wearableItemStore = useWearableItemStore()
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

const hasKing = computed(() => zone.current.type === 'sauvage' && !!zone.getKing(zone.current.id as SavageZoneId))

/** Progress toward the king fight while it is still locked, else null. */
const kingProgress = computed(() => {
  if (!hasKing.value || progress.canFightKing(zone.current.id))
    return null
  return {
    value: Math.min(wins.value, progress.fightsBeforeKing),
  }
})

const kingProgressLabel = computed(() =>
  t('components.battle.Main.kingProgress', {
    n: kingProgress.value?.value ?? 0,
    max: progress.fightsBeforeKing,
  }),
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
      const holder = wearableItemStore.getHolder(multiExp.id)
      if (holder)
        await dex.gainXp(holder, Math.round(xp * 0.5), undefined, undefined, zoneMaxLevel.value)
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
        <div class="top-bar">
          <UiButton
            v-tooltip="captureTooltip"
            type="icon"
            size="xs"
            class="dex-btn"
            :aria-label="t('components.battle.Main.zoneMons')"
            @click="zoneMonsModal.open()"
          >
            <img src="/items/shlageball/shlageball.webp" alt="" class="h-5 w-5" :class="{ 'opacity-50': !hasAllZoneMons }">
          </UiButton>
          <div class="top-title">
            <BattleHeader class="title-text" :zone-name="zoneName" />
            <BattleFightKingButton />
          </div>
          <div
            v-if="kingProgress"
            v-tooltip="kingProgressLabel"
            class="pill"
            role="progressbar"
            :aria-label="kingProgressLabel"
            :aria-valuemin="0"
            :aria-valuemax="progress.fightsBeforeKing"
            :aria-valuenow="kingProgress.value"
          >
            <span class="i-mdi:crown sc-crown" aria-hidden="true" />
            {{ kingProgress.value }}/{{ progress.fightsBeforeKing }}
          </div>
          <div v-else v-tooltip="winTooltip" class="pill">
            <span class="i-carbon-trophy sc-crown" aria-hidden="true" />
            {{ wins.toLocaleString() }}
          </div>
        </div>
      </template>
    </BattleRound>
    <ZoneMonsModal />
    <BattleCaptureLimitModal />
  </div>
</template>

<style scoped>
.top-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  background: linear-gradient(180deg, var(--sc-top-fade), transparent);
  color: var(--sc-fg);
}
.top-title {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 0;
}
.top-title .title-text {
  width: auto;
  min-width: 0;
}
.top-title :deep(.p-x-20) {
  padding-inline: 0;
}
.pill {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
  border-radius: 999px;
  background: var(--sc-glass-strong);
  color: var(--sc-fg);
  padding: 2px 8px;
  font-size: 12px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.sc-crown {
  color: var(--sc-crown);
}
</style>
