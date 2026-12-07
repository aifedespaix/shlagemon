<script setup lang="ts">
import type { ClickPop } from '~/components/battle/ClickPops.vue'
import type { DexShlagemon } from '~/type/shlagemon'
import { multiExp } from '~/data/items'

const props = withDefaults(defineProps<{
  player: DexShlagemon
  enemy: DexShlagemon
  clickAttack?: boolean
  captureEnabled?: boolean
  showXpBar?: boolean
  showEffects?: boolean
  tickDelay?: number
  forceShowOwnedBall?: boolean
  damageMultiplier?: number
}>(), {
  clickAttack: true,
  captureEnabled: true,
  showXpBar: true,
  showEffects: true,
  tickDelay: 1000,
  forceShowOwnedBall: undefined,
  damageMultiplier: 1,
})

const emit = defineEmits<{
  (e: 'end', result: 'win' | 'lose' | 'draw'): void
  (e: 'capture'): void
}>()

const { t } = useI18n()

const dex = useShlagedexStore()
const disease = useDiseaseStore()
const zone = useZoneStore()
const zoneMaxLevel = computed(() =>
  zone.current.type === 'sauvage'
    ? zone.current.maxLevel
    : undefined,
)
const wearableItemStore = useWearableItemStore()
const audio = useAudioStore()
const feedback = useBattleFeedbackStore()

const displayedPlayer = ref(props.player)
const nextPlayer = ref<DexShlagemon | null>(null)
const displayedEnemy = ref(props.enemy)
const nextEnemy = ref<DexShlagemon | null>(null)

const showOwnedBall = computed(() => props.forceShowOwnedBall !== undefined
  ? props.forceShowOwnedBall
  : zone.current.type === 'sauvage')

const enemyCaptured = computed<boolean>(() =>
  displayedEnemy.value
    ? dex.capturedBaseIds.has(displayedEnemy.value.base.id)
    : false,
)

const enemyRarity100Owned = computed<boolean>(() => {
  const enemy = displayedEnemy.value
  return enemy
    ? dex.shlagemons.some(m => m.base.id === enemy.base.id && m.rarity >= 100)
    : false
})

const enemyShinyOwned = computed<boolean>(() => {
  const enemy = displayedEnemy.value
  return enemy
    ? dex.shlagemons.some(m => m.base.id === enemy.base.id && m.isShiny)
    : false
})

const {
  playerHp,
  enemyHp,
  flashPlayer,
  flashEnemy,
  playerFainted,
  enemyFainted,
  showAttackCursor,
  cursorX,
  cursorY,
  cursorClicked,
  playerAttackKey,
  enemyAttackKey,
  playerEffect,
  enemyEffect,
  playerVariant,
  enemyVariant,
  battleActive,
  startBattle: coreStartBattle,
  stopBattle,
  attack,
} = useBattleCore({
  createEnemy: () => props.enemy,
  tickDelay: props.tickDelay,
  damageMultiplier: props.damageMultiplier,
})

/** Manual hits shown where the player tapped. */
const { entries: clickPops, push: pushClickPop, clear: clearClickPops } = useTimedEntries<Omit<ClickPop, 'id'>>(700, 6)
/** Incremented on each landed manual hit. */
const enemyClickHitKey = ref(0)
/** The enemy recoils on manual hits and on the player's auto-attacks. */
const enemyHitKey = computed(() => enemyClickHitKey.value + playerAttackKey.value)
/**
 * Damage of the latest manual hits, already displayed by `BattleClickPops`:
 * the matching HP drops are not shown a second time under the enemy name.
 */
const clickDamageQueue: number[] = []
/** Time of the last fight start, used to hide the automatic full heal. */
let lastBattleStart = 0

function skipEnemyFloating(delta: number): boolean {
  if (delta < 0 && clickDamageQueue[0] === -delta) {
    clickDamageQueue.shift()
    return true
  }
  return false
}

/** Hide the automatic full heal applied between two fights (not a real heal). */
function skipPlayerFloating(delta: number): boolean {
  return delta > 0 && (!battleActive.value || Date.now() - lastBattleStart < 150)
}

/**
 * Manual hit at a point of the enemy area (px, relative to it): applies the
 * damage, then plays the hit feedback (number, ring, recoil, sound).
 */
function performClickAttack(x: number, y: number) {
  const before = enemyHp.value
  attack()
  const damage = before - enemyHp.value
  if (damage <= 0)
    return
  clickDamageQueue.push(damage)
  if (clickDamageQueue.length > 3)
    clickDamageQueue.shift()
  pushClickPop({ x, y, amount: damage })
  enemyClickHitKey.value++
  feedback.registerClick()
  audio.playSynthSfx('click')
}

// Throttle manual click attacks to prevent UI freeze during rapid input.
// Trailing call enabled: a tap made inside the window is delayed, never lost.
const throttledAttack = useThrottleFn(performClickAttack, 200, true, true)

const showConfetti = ref(false)

const canClickAttack = computed(() =>
  props.clickAttack && playerHp.value > 0 && enemyHp.value > 0,
)

watch(canClickAttack, (val) => {
  if (!val)
    showAttackCursor.value = false
})

function startBattle() {
  lastBattleStart = Date.now()
  clickDamageQueue.length = 0
  clearClickPops()
  dex.setActiveShlagemon(displayedPlayer.value)
  coreStartBattle(displayedEnemy.value)
}

function emitResult(result: 'win' | 'lose' | 'draw') {
  emit('end', result)
}

function handleEnd() {
  const win = enemyHp.value <= 0 && playerHp.value > 0
  const lose = playerHp.value <= 0 && enemyHp.value > 0
  if (win)
    emitResult('win')
  else if (lose)
    emitResult('lose')
  else
    emitResult('draw')
}

async function onCaptureEnd(success: boolean) {
  if (success && props.enemy) {
    notifyAchievement({ type: 'capture', shiny: props.enemy.isShiny })
    if (dex.activeShlagemon) {
      const xp = dex.xpGainForLevel(props.enemy.lvl)
      feedback.pushReward(0, dex.effectiveXpGain(dex.activeShlagemon, xp, zoneMaxLevel.value))
      await dex.gainXp(dex.activeShlagemon, xp, undefined, undefined, zoneMaxLevel.value)
      const holder = wearableItemStore.getHolder(multiExp.id)
      if (holder)
        await dex.gainXp(holder, Math.round(xp * 0.5), undefined, undefined, zoneMaxLevel.value)
    }
    emit('capture')
    showConfetti.value = true
    useTimeoutFn(() => (showConfetti.value = false), 800)
  }
  else {
    startBattle()
  }
}

watch(
  () => props.enemy.id,
  (id, oldId) => {
    if (id === oldId)
      return
    const val = props.enemy
    stopBattle()
    displayedEnemy.value = val
    startBattle()
  },
  { immediate: true },
)

watch(
  () => props.player,
  (val, old) => {
    if (!old) {
      stopBattle()
      displayedPlayer.value = val
      startBattle()
      return
    }
    if (playerFainted.value) {
      nextPlayer.value = val
    }
    else {
      stopBattle()
      displayedPlayer.value = val
      startBattle()
    }
  },
  { immediate: true },
)

const { start: startEnemyFaintFallback, stop: stopEnemyFaintFallback } = useTimeoutFn(onEnemyFaintEnd, 600, { immediate: false })
const { start: startPlayerFaintFallback, stop: stopPlayerFaintFallback } = useTimeoutFn(onPlayerFaintEnd, 600, { immediate: false })

function onEnemyFaintEnd() {
  stopEnemyFaintFallback()
  if (enemyFainted.value)
    handleEnd()
  if (nextEnemy.value) {
    displayedEnemy.value = nextEnemy.value
    startBattle()
  }
}

async function onPlayerFaintEnd() {
  stopPlayerFaintFallback()
  if (playerFainted.value)
    handleEnd()
  await nextTick()
  if (nextPlayer.value) {
    displayedPlayer.value = nextPlayer.value
    nextPlayer.value = null
    startBattle()
  }
}

watch(enemyFainted, (val) => {
  if (val)
    startEnemyFaintFallback()
  else
    stopEnemyFaintFallback()
})

watch(playerFainted, (val) => {
  if (val)
    startPlayerFaintFallback()
  else
    stopPlayerFaintFallback()
})

function onMouseMove(e: MouseEvent) {
  if (!canClickAttack.value)
    return
  cursorX.value = e.clientX
  cursorY.value = e.clientY
}

function onMouseEnter() {
  if (canClickAttack.value)
    showAttackCursor.value = true
}

function onMouseLeave() {
  if (!canClickAttack.value)
    return
  showAttackCursor.value = false
}

const { start: resetCursorClicked } = useTimeoutFn(() => (cursorClicked.value = false), 120, { immediate: false })

const enemyArea = ref<HTMLElement | null>(null)

function onClick(e: MouseEvent) {
  if (!canClickAttack.value)
    return
  // Feedback visuel bref : l'épée « s'enfonce » puis revient à son état normal.
  cursorClicked.value = true
  resetCursorClicked()
  const rect = enemyArea.value?.getBoundingClientRect()
  const x = rect
    ? e.clientX - rect.left
    : 0
  const y = rect
    ? e.clientY - rect.top
    : 0
  throttledAttack(x, y)
}
</script>

<template>
  <div class="w-full flex flex-1 flex-col items-center gap-2 overflow-hidden">
    <slot name="header" />
    <div class="relative w-full flex flex-1 items-center justify-center gap-2 overflow-hidden">
      <div v-if="showConfetti" class="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div class="confetti">
          🎉
        </div>
      </div>
      <div class="h-full w-full flex-1">
        <Transition name="fade-scale" mode="out-in">
          <div :key="displayedPlayer?.id" class="relative h-full w-full flex justify-center">
            <BattleShlagemon
              :mon="displayedPlayer"
              :hp="playerHp"
              :fainted="playerFainted"
              :flash="flashPlayer"
              :skip-floating="skipPlayerFloating"
              :hit-key="enemyAttackKey"
              :lunge-key="playerAttackKey"
              flipped
              :effects="props.showEffects ? dex.effects : []"
              :disease="disease.active"
              :disease-remaining="disease.remaining"
              owned
              belongs-to-player
              class="flex-1"
              @faint-end="onPlayerFaintEnd"
            />
            <BattleToast v-if="playerEffect" :message="playerEffect" :variant="playerVariant" />
          </div>
        </Transition>
      </div>
      <div class="vs font-bold">
        {{ t('components.battle.Round.vs') }}
      </div>
      <div
        ref="enemyArea"
        class="relative h-full w-full flex-1"
        @click="onClick"
        @mousemove="onMouseMove"
        @mouseenter="onMouseEnter"
        @mouseleave="onMouseLeave"
      >
        <Transition name="fade-scale" mode="out-in">
          <div :key="displayedEnemy?.id" class="relative h-full w-full flex justify-center">
            <BattleShlagemon
              :mon="displayedEnemy"
              :hp="enemyHp"
              color="bg-red-500"
              :fainted="enemyFainted"
              :flash="flashEnemy"
              :hit-key="enemyHitKey"
              :lunge-key="enemyAttackKey"
              :skip-floating="skipEnemyFloating"
              :show-ball="showOwnedBall"
              :owned="enemyCaptured"
              :owns-rarity-100="enemyRarity100Owned"
              :owns-shiny="enemyShinyOwned"
              class="h-full w-full"
              @faint-end="onEnemyFaintEnd"
            />
            <BattleToast v-if="enemyEffect" :message="enemyEffect" :variant="enemyVariant" />
          </div>
        </Transition>
        <BattleClickPops :entries="clickPops" />
        <BattleRewardPops />
        <BattleTapHint v-if="canClickAttack && feedback.showTapHint" />
        <BattleAttackCursor
          v-if="canClickAttack && showAttackCursor"
          :x="cursorX"
          :y="cursorY"
          :clicked="cursorClicked"
        />
      </div>
    </div>
    <slot />
    <ShlagemonXpBar
      v-if="props.showXpBar && dex.activeShlagemon"
      class="max-w-160 w-full self-center px-2"
      compact
      :mon="dex.activeShlagemon"
    />
  </div>
  <BattleCapture
    v-if="props.captureEnabled"
    :enemy="props.enemy"
    :enemy-hp="enemyHp"
    :player-hp="playerHp"
    :stop-battle="stopBattle"
    @finished="onCaptureEnd"
  />
</template>

<style scoped>
.fade-scale-enter-active,
.fade-scale-leave-active {
  transition:
    opacity 0.3s ease,
    transform 0.3s ease;
}
.fade-scale-enter-from,
.fade-scale-leave-to {
  opacity: 0;
  transform: scale(0.9);
}

.confetti {
  animation: confetti-pop 0.8s ease forwards;
  font-size: 3rem;
}

@keyframes confetti-pop {
  0% {
    transform: scale(0);
    opacity: 0;
  }
  50% {
    transform: scale(1.3);
    opacity: 1;
  }
  100% {
    transform: scale(1);
    opacity: 0;
  }
}
</style>
