<script setup lang="ts">
import type { Stoppable } from '@vueuse/shared'
import type { DexShlagemon } from '~/type/shlagemon'
import { arenaChallengeTier, arenaFirstWinTier, arenaChallengeKey as challengeKey } from '~/data/lootbox/tiers'
import { toast } from '~/modules/toast'
import { isLevelTooLow, pickBestTeam } from '~/utils/arenaMatchup'
import { BATTLE_PAUSE, battlePause, canPace } from '~/utils/battleIntro'
import { cloneDexShlagemon } from '~/utils/clone'
import { delay } from '~/utils/delay'

const dex = useShlagedexStore()
const audio = useAudioStore()
const arena = useArenaStore()
const featureLock = useFeatureLockStore()
const multiExp = useMultiExpStore()
/** Budget de soin de niveau de chaque Shlagémon de l'équipe, par id (voir utils/levelUpHeal). */
const levelHealBudgets = new Map<string, { usedPercent: number }>()
const panel = useMainPanelStore()
const zone = useZoneStore()
const badgeBox = useBadgeBoxStore()
const player = usePlayerStore()
const progress = useZoneProgressStore()
const developer = useDeveloperStore()
const lootBox = useLootBoxStore()
const lootBoxModal = useLootBoxModalStore()
const { t } = useI18n()

const enemyDexTeam = computed(() => arena.lineupDex)
const showDex = ref(false)
const activeSlot = ref<number | null>(null)
const currentSelection = ref<DexShlagemon | null>(null)
const selectedEnemy = computed(() =>
  activeSlot.value !== null
    ? enemyDexTeam.value[activeSlot.value]
    : undefined,
)
const showDuel = ref(false)
/** Accueil de l'arène d'abord, puis la préparation de l'équipe. */
const stage = ref<'hub' | 'build'>('hub')
const busyIds = useBusyShlagemonIds()
let nextTimer: Stoppable<[]> | undefined

// « Back »: team building returns to the hub, the hub and a defeat leave the arena.
// A won fight stays until the badge is collected, and a duel has its own layer (BattleHeader).
useBackLayer(() => {
  if (showDuel.value || arena.result === 'win')
    return
  if (arena.result === 'none' && stage.value === 'build')
    stage.value = 'hub'
  else
    quit()
})

const playerSelection = computed(() =>
  arena.selections.map(id => dex.shlagemons.find(m => m.id === id) || null),
)

const forecast = useArenaForecast()
/** Note d'un duel tirée du pronostic affiché, pour que l'auto et les barres disent pareil. */
function forecastScore(ally: DexShlagemon, foe: DexShlagemon) {
  const margin = forecast(ally, foe).margin
  return Math.max(-4, Math.min(4, Math.log(margin)))
}

/** Remet les Shlagémons déjà choisis aux meilleurs rangs, sans en changer. */
function reorder() {
  const chosen = playerSelection.value.filter(mon => mon !== null)
  const picks = pickBestTeam(chosen, enemyDexTeam.value, forecastScore)
  // Quelqu'un ne passe nulle part (trop faible) : mieux vaut ne rien bouger.
  const placed = picks.filter(Boolean).length === chosen.length
  if (!placed || picks.every((id, i) => id === arena.selections[i])) {
    toast.info(t('components.arena.Panel.orderKept'), { category: 'combat', level: 0 })
    return
  }
  arena.selections = picks
}

/** Équipe automatique : niveaux, stats et surtout avantages de types contre l'arène. */
async function autoSelect() {
  const busy = new Set(busyIds.value)
  const pool = dex.shlagemons.filter(m => !busy.has(m.id))
  const picks = pickBestTeam(pool, enemyDexTeam.value, forecastScore)
  for (const [i, id] of picks.entries()) {
    // Un rang sans candidat valide est vidé : l'ancien choix ne doit pas rester s'il est devenu interdit.
    arena.selectPlayer(i, id)
    await delay(80)
  }
}

function openDex(i: number) {
  activeSlot.value = i
  currentSelection.value = playerSelection.value[i] ?? null
  showDex.value = true
}

function onMonSelected(mon: DexShlagemon) {
  if (activeSlot.value === null)
    return
  const foe = enemyDexTeam.value[activeSlot.value]
  if (foe && isLevelTooLow(mon, foe))
    return
  arena.selectPlayer(activeSlot.value, mon.id)
  showDex.value = false
}

/** Abandon en plein combat : compte comme une défaite. */
function giveUp() {
  nextTimer?.stop()
  arena.finish(false)
  showDuel.value = false
}

function quit() {
  arena.reset()
  panel.showVillage()
}

/** Bouton « Village » : un badge gagné est pris au passage (la boîte reste dans la file). */
function leaveArena() {
  if (arena.result === 'win' && !showDuel.value)
    collectBadge()
  else
    quit()
}

function startBattle() {
  // Garde-fou : jamais de Shlagémon trop faible face à sa cible, quoi qu'il arrive à la sélection.
  const invalid = arena.selections.some((id, i) => {
    const mon = dex.shlagemons.find(m => m.id === id)
    return !mon || (enemyDexTeam.value[i] && isLevelTooLow(mon, enemyDexTeam.value[i]))
  })
  if (invalid)
    return
  const team = arena.selections
    .map(id => dex.shlagemons.find(m => m.id === (id || ''))!)
    .map(mon => arena.buildFighter(mon))
  const enemies = enemyDexTeam.value.map((m) => {
    const clone = cloneDexShlagemon(toRaw(m))
    clone.hpCurrent = clone.hp
    return clone
  })
  levelHealBudgets.clear()
  arena.start(team, enemies)
  arena.currentIndex = 0
  showDuel.value = true
}

/** Première victoire : la boîte de l'arène rejoint la file (une seule fois par arène). */
function grantFirstWinBox(arenaId: string): string | null {
  const tier = arenaFirstWinTier[arenaId]
  return tier
    ? lootBox.grant(tier, 'arena', `${arenaId}:first`)
    : null
}

/** Défi réussi : palier mémorisé, une boîte à chaque victoire (rejouable). */
function earnChallenge(): string | null {
  // Un palier rejoué ne monte plus le compteur : les quêtes le lisent à part.
  if (arena.challenge <= progress.getChallengeCleared(zone.current.id))
    notifyAchievement({ type: 'tally', key: 'challengerematch' })
  progress.clearChallenge(zone.current.id, arena.challenge)
  toast.success(arena.challenge === 4
    ? t('components.arena.ResultView.anomalyTitle')
    : t('components.arena.ResultView.challengeTitle', { n: arena.challenge }), { category: 'combat', level: 1 })
  const boxId = lootBox.grantDaily(arenaChallengeTier[arena.challenge], 'arena-challenge', challengeKey(arena.arenaData?.id ?? zone.current.id, arena.challenge))
  // Défi Anomalie : la première victoire du jour rapporte aussi des Schlags purs.
  if (boxId && arena.challenge === 4)
    useGameStore().addShlagpur(300, { toast: true })
  if (arena.challenge === 4)
    notifyAchievement({ type: 'arena-anomaly' })
  return boxId
}

function earnBadge(): string | null {
  if (!arena.arenaData)
    return null
  useQuestsStore().trackDaily({ kind: 'arena' })
  notifyAchievement({ type: 'tally', key: 'arenawin' })
  // Victoire pendant l'anomalie hors Défi 200/200 (celui-là a son compteur).
  if (useAnomalyStore().active && arena.challenge !== 4)
    notifyAchievement({ type: 'tally', key: 'anomalyarena' })
  if (arena.challenge > 0)
    return earnChallenge()
  player.earnBadge(arena.arenaData.id)
  badgeBox.addBadge(arena.arenaData.badge)
  progress.completeArena(zone.current.id)
  toast.success(t('components.arena.ResultView.winTitle', {
    name: t(arena.arenaData.badge.name),
  }), { category: 'combat', level: 1 })
  return grantFirstWinBox(arena.arenaData.id)
}

/** Victoire : on prend le badge puis retour au village. */
function collectBadge(openBox = false) {
  const boxId = earnBadge()
  arena.reset()
  panel.showVillage()
  if (openBox && boxId)
    lootBoxModal.openBox(boxId)
}

function completeArenaDebug() {
  if (!developer.debug || !arena.arenaData)
    return
  collectBadge()
}

/** Même équipe, on relance tout de suite. */
function retry() {
  arena.rematch()
  startBattle()
}

/** On retourne à la préparation, l'équipe choisie est gardée. */
function edit() {
  arena.rematch()
  stage.value = 'build'
  showDuel.value = false
}

/**
 * XP du duel gagné, versée au vrai Shlagémon (le combat se joue sur un clone) :
 * soin partiel au niveau gagné, plafonné sur le combat.
 */
async function rewardDuelXp() {
  const fighter = arena.team[arena.currentIndex]
  const defeated = arena.enemyTeam[arena.currentIndex]
  const real = fighter && dex.shlagemons.find(m => m.id === fighter.id)
  if (!real || !defeated)
    return
  const budget = levelHealBudgets.get(real.id) ?? { usedPercent: 0 }
  levelHealBudgets.set(real.id, budget)
  const xp = dex.xpGainForLevel(defeated.lvl)
  const healed = await dex.gainXpPartialHeal(real, multiExp.keptXp(xp), budget, defeated.lvl)
  if (healed > 0)
    toast.info(t('components.arena.Panel.levelHeal', { n: healed }), { category: 'combat', level: 0 })
  await multiExp.distribute(xp, defeated.lvl, arena.enemyTeam.length)
}

/** Avant l'écran de fin, le temps de voir qui est tombé. Faux si le combat a été abandonné entre-temps. */
async function showLastFall(): Promise<boolean> {
  if (canPace())
    await battlePause(BATTLE_PAUSE.trainerEnd, 1000 / arena.speed)
  return showDuel.value && arena.result === 'none'
}

async function onDuelEnd(win: boolean) {
  arena.recordDuel(win)
  if (win)
    await rewardDuelXp()
  if (!win) {
    if (!await showLastFall())
      return
    arena.finish(false)
    showDuel.value = false
    return
  }

  if (arena.currentIndex >= arena.team.length - 1) {
    if (!await showLastFall())
      return
    audio.playSfx('trainer-win')
    arena.finish(true)
    showDuel.value = false
  }
  else {
    nextTimer = useTimeoutFn(proceedNext, 250)
  }
}

function proceedNext() {
  nextTimer?.stop()
  arena.currentIndex += 1
  // Il a pu évoluer entre-temps (multi-XP) : on relit sa forme actuelle.
  arena.refreshFighter(arena.currentIndex)
  showDuel.value = true
}

// Les colonnes restent comme ailleurs au village : seules les potions sont
// bloquées (voir `isPotion`). La carte, elle, reste fermée.
onMounted(featureLock.lockZones)
onUnmounted(() => {
  nextTimer?.stop()
  featureLock.unlockAll()
})
</script>

<template>
  <LayoutTitledPanel title="" village :show-footer="false" class="relative" @exit="leaveArena">
    <ArenaPotionsPaused />
    <ArenaResultView
      v-if="arena.result !== 'none' && !showDuel"
      @collect="collectBadge"
      @retry="retry"
      @edit="edit"
    />
    <ArenaHub
      v-else-if="stage === 'hub' && !showDuel"
      @start="stage = 'build'"
    />
    <ArenaTeamBuilder
      v-else-if="!showDuel"
      @slot="openDex"
      @auto="autoSelect"
      @order="reorder"
      @fight="startBattle"
    >
      <template #extra>
        <UiButton
          v-if="developer.debug && arena.arenaData"
          v-tooltip="t('components.arena.Panel.debug.finish')"
          size="xs"
          type="icon"
          :aria-label="t('components.arena.Panel.debug.finish')"
          @click="completeArenaDebug"
        >
          <div class="i-carbon-flash-filled" />
        </UiButton>
      </template>
    </ArenaTeamBuilder>
    <ArenaSelectionModal
      v-if="selectedEnemy && showDex"
      v-model="showDex"
      :mon="selectedEnemy"
      :rank="(activeSlot ?? 0) + 1"
      :selected="arena.selections.filter(Boolean) as string[]"
      :initial="currentSelection"
      @select="onMonSelected"
    />
    <div v-if="showDuel" class="tiny-scrollbar relative h-full w-full flex flex-1 flex-col items-center gap-2 overflow-auto py-2">
      <ArenaDuel
        :player="arena.team[arena.currentIndex]"
        :enemy="arena.enemyTeam[arena.currentIndex]"
        :trainer="arena.arenaData?.character"
        :last-enemy="arena.currentIndex >= arena.enemyTeam.length - 1"
        @end="onDuelEnd"
      >
        <template #header>
          <ArenaBattleHeader @give-up="giveUp" />
        </template>
      </ArenaDuel>
      <ArenaDuelCall :key="arena.currentIndex" />
    </div>
  </LayoutTitledPanel>
</template>
