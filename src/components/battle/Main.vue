<script setup lang="ts">
import type { DexShlagemon } from '~/type'
import { storeToRefs } from 'pinia'
import { zoneGuests } from '~/data/anomalyGuests'
import { comboFactor } from '~/data/combos'
import { allShlagemons } from '~/data/shlagemons'
import { toast } from '~/modules/toast'
import { useWildLevelStore } from '~/stores/wildLevel'
import { rollAnomalyLevel, rollAnomalyRarity } from '~/utils/anomalyEncounter'
import { rollGuestPool } from '~/utils/anomalyGuests'
import { shlagpurForKill } from '~/utils/anomalyReward'
import { rollAppeauLevel } from '~/utils/appeaux'
import { ultraShinySfx } from '~/utils/celebrationSound'
import { rollLure } from '~/utils/comboLure'
import { CUCK_RING_ID, cuckMoneyReward } from '~/utils/cuckRing'
import { applyCurrentStats, applyStats, createDexShlagemon } from '~/utils/dexFactory'
import { FACH_HOUR_SHINY_CHANCE, FACH_HOUR_SPAWN_SHARE, FACH_HOUR_ULTRA_FACTOR, fachHourType, isFachHour } from '~/utils/fachHour'
import { itemPerk } from '~/utils/itemPerks'
import { liberationFactor } from '~/utils/liberation'
import { pickByAlphabet } from '~/utils/spawn'
import { makeUltra, ultraChance } from '~/utils/ultra'
import { WEATHER_SPAWN_SHARE } from '~/utils/weather'

const { t } = useI18n()
const ui = useUIStore()
const dex = useShlagedexStore()
const throws = useThrowStore()
const bar = useBarStore()
const zone = useZoneStore()
const zoneMaxLevel = computed(() =>
  zone.current.type === 'sauvage'
    ? zone.current.maxLevel
    : undefined,
)
const { selectedAt } = storeToRefs(zone)
const progress = useZoneProgressStore()
const multiExp = useMultiExpStore()
const principalChange = usePrincipalChangeStore()
const events = useEventStore()
const game = useGameStore()
const festival = useFestivalStore()
const audio = useAudioStore()
const battleStats = useBattleStatsStore()
const wildLevel = useWildLevelStore()
const feedback = useBattleFeedbackStore()
const anomaly = useAnomalyStore()
const resistance = useResistanceStore()
const ambush = useAmbushStore()
const trainerBattle = useTrainerBattleStore()
const panel = useMainPanelStore()
const travel = useZoneTravelStore()
const combos = useCombosStore()
const { accessibleZones } = useZoneAccess(toRef(dex, 'highestLevel'))
const weather = useWeatherStore()
const appeau = useAppeauStore()

const enemy = ref(null as DexShlagemon | null)

function createEnemy(): DexShlagemon | null {
  const available = zone.current.shlagemons?.length ? zone.current.shlagemons : allShlagemons
  let pool = available
  // Fach'Hour : une rencontre d'anomalie sur trois vise le type de l'heure.
  if (anomaly.active && Math.random() < FACH_HOUR_SPAWN_SHARE) {
    const hour = fachHourType()
    const fached = available.filter(b => b.types.some(ty => ty.id === hour))
    if (fached.length)
      pool = fached
  }
  // Météo et nuit (avant l'anomalie) : les types favorisés sortent plus souvent.
  if (weather.boosted.length && Math.random() < WEATHER_SPAWN_SHARE) {
    const favored = available.filter(b => b.types.some(ty => weather.boosts(ty.id)))
    if (favored.length)
      pool = favored
  }
  // Anomalie : évolutions, légendaires et starters sortent aussi (voir utils/anomalyGuests).
  const guests = anomaly.active
    ? rollGuestPool(zoneGuests[zone.current.id])
    : null
  if (guests)
    pool = [...guests]
  const last = progress.lastEncounters[zone.current.id]
  if (last?.length >= 3 && last.every(id => id === last[0])) {
    const filtered = pool.filter(b => b.id !== last[0])
    if (filtered.length)
      pool = filtered
  }
  const count = progress.getEncounterCount(zone.current.id)
  const natural = pickByAlphabet(pool, count)
  progress.registerEncounter(zone.current.id, natural.id)
  // Mélange secret : il peut attirer un visiteur d'une autre zone déjà ouverte.
  const mix = combos.activeFor(dex.activeShlagemon)
  const visitor = rollLure(mix, accessibleZones.value.flatMap(z => z.shlagemons ?? []))
  const base = visitor?.base ?? natural
  const min = Number(zone.current.minLevel ?? 1)
  const zoneMax = zoneMaxLevel.value ?? (min + 1)
  const max = Math.max(zoneMax - 1, min)
  // Anomalie : niveau 1-200 et rareté 100-200 dans n'importe quelle zone.
  // Un appeau qui sonne l'emporte sur la zone comme sur l'anomalie.
  const lvl = appeau.range
    ? rollAppeauLevel(appeau.range)
    : anomaly.active
      ? rollAnomalyLevel(dex.highestLevel)
      : Math.floor(Math.random() * (max - min + 1)) + min
  const created = createDexShlagemon(base, false, lvl, wildLevel.highestWildLevel)
  if (anomaly.active && created.base.id !== 'wem') {
    created.rarity = rollAnomalyRarity()
    created.rarityFollowsLevel = false
    applyStats(created)
    applyCurrentStats(created)
  }
  // Fach'Hour : les sauvages de ce type sont plus souvent shiny (3 % au lieu de 1 %) et ultra shiny (×2).
  const fached = anomaly.active && isFachHour(created)
  if (fached && !created.isShiny && Math.random() < (FACH_HOUR_SHINY_CHANCE - 0.01) / 0.99)
    created.isShiny = true
  // Bonus de fête et objet porté : relèvent la chance shiny de base (1 %).
  const extraShiny = festival.bonus('shiny') - 1 + itemPerk(dex.activeShlagemon?.heldItemId, 'shiny') / 100
  if (!created.isShiny && Math.random() < 0.01 * extraShiny)
    created.isShiny = true
  const ultraRoll = ultraChance(resistance.ultraSteps) * resistance.ultraFactor * (fached ? FACH_HOUR_ULTRA_FACTOR : 1)
  const comboShiny = (visitor?.shinyChance ?? 0) + mix.reduce((sum, c) => sum + (c.effects.shiny ?? 0), 0)
  if (!created.isShiny && comboShiny > 0 && Math.random() < comboShiny)
    created.isShiny = true
  if (visitor) {
    toast(t('stores.combos.visitor', {
      name: t(created.base.name),
    }), { category: 'shlagemon', level: 1 })
  }
  if (anomaly.active && Math.random() < ultraRoll) {
    // Ultra shiny : mini-boss 200/200, un tiers plus costaud, capturable à la Master seulement.
    makeUltra(created)
    ultraShinySfx()
    return created
  }
  if (created.isShiny)
    audio.playSfx('shiny')
  return created
}

function healShlagemon() {
  if (dex.activeShlagemon)
    dex.activeShlagemon.hpCurrent = dex.maxHp(dex.activeShlagemon)
}

/** Un seul démarrage en attente : la dernière demande gagne (jamais plusieurs ennemis créés d'affilée). */
let startToken = 0

async function startBattle() {
  const token = ++startToken
  // Pas de nouvelle rencontre (ni de cri de shiny) tant que le voyage vers la zone
  // n'est pas terminé, qu'une évolution est à l'écran ou qu'une capture est en cours :
  // l'ennemi lancé ne doit pas changer sous la ball.
  const evolution = useEvolutionStore()
  const battleStore = useBattleStore()
  if (!battleStore.captureBusy)
    healShlagemon()
  while (travel.active || evolution.blocking || battleStore.captureBusy) {
    // En route, l'ennemi de la zone quittée ne reste pas à l'écran.
    if (travel.active && !battleStore.captureBusy)
      enemy.value = null
    await travel.waitArrival()
    await evolution.waitCalm()
    await battleStore.waitCaptureIdle()
    if (token !== startToken)
      return
  }
  if (token !== startToken)
    return
  healShlagemon()
  enemy.value = createEnemy()
}

onMounted(startBattle)
// La scène peut être démontée pendant l'attente (la carte la remplace sur PC) :
// l'attente abandonnée ne doit pas créer une rencontre fantôme à l'arrivée.
onBeforeUnmount(() => {
  startToken++
})

watch(
  () => dex.activeShlagemon,
  (mon, prev) => {
    if (mon && prev && prev.id !== mon.id)
      mon.hpCurrent = dex.maxHp(mon)
    if (mon && prev?.id !== mon?.id)
      startBattle()
  },
)

// Changer d'appeau rappelle un nouvel adversaire à la bonne hauteur.
watch(
  () => appeau.calls,
  () => startBattle(),
)

watch(
  selectedAt,
  () => {
    if (dex.activeShlagemon)
      dex.activeShlagemon.hpCurrent = dex.maxHp(dex.activeShlagemon)
    startBattle()
  },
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
    // Avec un appeau réglé sous la zone, les victoires ne font pas sortir le roi.
    if (!appeau.range || defeated.lvl >= zone.current.minLevel)
      progress.addWin(zone.current.id)
    useVillageFStore().trackWin(zone.current.id)
    useQuestsStore().trackDaily({
      kind: 'win',
      zone: zone.current.id,
      types: defeated.base.types.map(type => type.id),
    })
    const coinsBefore = game.shlagidolar
    const mix = combos.use(dex.activeShlagemon)
    const comboXp = comboFactor(mix, 'xp')
    game.addShlagidolar(Math.round(cuckMoneyReward(
      zone.rewardMultiplier,
      dex.activeShlagemon?.heldItemId === CUCK_RING_ID,
      bar.drunkLevel,
    ) * festival.bonus('dollars') * comboFactor(mix, 'money') * (1 + itemPerk(dex.activeShlagemon?.heldItemId, 'dollars') / 100) * liberationFactor('dollars')), { source: 'combat' })
    // Objet de Noël : de temps en temps, la victoire laisse un cadeau.
    if (Math.random() * 100 < itemPerk(dex.activeShlagemon?.heldItemId, 'loot'))
      useLootBoxStore().grant('normal', 'event')
    notifyAchievement({
      type: 'battle-win',
      stronger,
      species: defeated.base.id,
      fachHour: anomaly.active && isFachHour(defeated),
    })
    const shlagpur = anomaly.active
      ? Math.round(shlagpurForKill(defeated.lvl, defeated.rarity, resistance.shlagpurPct, isFachHour(defeated), !!defeated.isUltra, resistance.masteryFactor) * liberationFactor('shlagpur'))
      : 0
    if (shlagpur > 0)
      game.addShlagpur(shlagpur)
    feedback.pushReward(
      game.shlagidolar - coinsBefore,
      dex.activeShlagemon
        ? dex.effectiveXpGain(dex.activeShlagemon, multiExp.keptXp(Math.floor(dex.xpGainForLevel(defeated.lvl) * festival.bonus('xp') * comboXp * throws.xpFactor(defeated.id) * liberationFactor('xp'))), defeated.lvl)
        : 0,
      shlagpur,
    )
    if (dex.activeShlagemon) {
      const xp = Math.floor(dex.xpGainForLevel(defeated.lvl) * festival.bonus('xp') * comboXp * throws.xpFactor(defeated.id) * liberationFactor('xp'))
      await dex.gainXp(dex.activeShlagemon, multiExp.keptXp(xp), undefined, undefined, defeated.lvl)
      await multiExp.distribute(xp, defeated.lvl)
    }
    appeau.wildDefeated()
    // Anomalie : de temps en temps, un roi ou une reine contaminé t'attaque (voir stores/ambush.ts).
    const attacker = ambush.afterWin()
    if (attacker) {
      enemy.value = null
      trainerBattle.setQueue([attacker])
      panel.showTrainerBattle()
      return
    }
  }
  else if (result === 'lose') {
    battleStats.addLoss()
    notifyAchievement({ type: 'battle-loss' })
  }
  enemy.value = null
  principalChange.flushQueued()
  startBattle()
}

function onCapture() {
  appeau.wildDefeated()
  enemy.value = null
  principalChange.flushQueued()
  startBattle()
}
</script>

<template>
  <div class="relative w-full flex flex-1 flex-col overflow-hidden p-1">
    <BattleExhaustedBanner />
    <BattleRound
      v-if="dex.activeShlagemon && enemy"
      :player="dex.activeShlagemon"
      :enemy="enemy"
      @end="handleEnd"
      @capture="onCapture"
    >
      <template #header>
        <ZoneHeader v-if="!ui.isMobile" />
        <ZoneInfoBand />
        <QuestTracker />
      </template>
      <BattleFightKingButton />
    </BattleRound>
    <!-- En route : le décor et l'entête de la zone d'arrivée, sans rencontre. -->
    <div
      v-else-if="travel.active"
      class="relative min-h-0 w-full flex flex-1 flex-col overflow-hidden rounded-lg"
    >
      <BattleSceneBackground :zone-id="zone.current.id" />
      <div class="relative z-20 flex-none">
        <ZoneHeader v-if="!ui.isMobile" />
        <ZoneInfoBand />
      </div>
    </div>
    <ZoneMonsModal />
    <BattleCaptureLimitModal />
  </div>
</template>
