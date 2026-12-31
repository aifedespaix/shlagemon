<script setup lang="ts">
import type { ClickPop } from '~/components/battle/ClickPops.vue'
import type { InfoCardBarKind, InfoCardOwnership, InfoCardReaction } from '~/components/battle/InfoCard.vue'
import type { BallId } from '~/data/items/shlageball'
import type { Character } from '~/type/character'
import type { DexShlagemon } from '~/type/shlagemon'
import type { CaptureState } from '~/utils/captureProgress'
import { throwables } from '~/data/items/throwables'
import { toast } from '~/modules/toast'
import { shlagpurForCapture } from '~/utils/anomalyReward'
import { duelHits, estimateDifficulty } from '~/utils/battleDifficulty'
import { BATTLE_PAUSE, battlePause, canPace, enterField, isOnField, leaveField } from '~/utils/battleIntro'
import { getCaptureInterest, getDuplicateOutcome } from '~/utils/captureInterest'
import { ultraShinySfx } from '~/utils/celebrationSound'
import { clickDamageRange, clickPower } from '~/utils/clickDamage'
import { CAPTURE_FAIL_PAUSE_MS, combatTempo } from '~/utils/combat'
import { xpForLevel } from '~/utils/dexFactory'
import { enemyKitEffects } from '~/utils/enemyKit'
import { isFachHour } from '~/utils/fachHour'

import { HAPTIC, vibrate } from '~/utils/haptics'
import { implantCritChance } from '~/utils/implants'
import { hasShiny } from '~/utils/shiny'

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
  /** Raison du verrou de capture affiché sur la carte ennemie (ex. combat de dresseur). */
  captureLock?: 'trainer'
  /** Ce que le combat laisse lancer depuis la carte du joueur (battle/ItemDock). */
  items?: 'wild' | 'trainer' | 'king' | 'boss' | 'forbidden'
  /** Objet que le dresseur adverse garde en poche (un seul usage). */
  foeItem?: 'grenade' | 'lid' | 'kebab' | null
  /** Dresseur adverse affiché dans la scène (combat de dresseur). */
  trainer?: Character
  /** Le dresseur est contaminé par l'anomalie (attaque surprise) : halo violet. */
  trainerCorrupted?: boolean
  /** Dernier Shlagémon de l'équipe adverse : sa chute fait réagir le dresseur par une défaite. */
  lastEnemy?: boolean
  /** Titre de l'entrée « VS » face au dresseur ; vide : pas d'entrée. */
  versusTitle?: string
  /** Qui annoncer dans le « VS » quand aucun dresseur n'est en scène (boss final). */
  versusFoe?: Character
  /** Combat prêté (duel d'appeau) : rien ne va dans les statistiques. */
  untracked?: boolean
}>(), {
  clickAttack: true,
  captureEnabled: true,
  showXpBar: true,
  showEffects: true,
  tickDelay: 1000,
  forceShowOwnedBall: undefined,
  damageMultiplier: 1,
  captureLock: undefined,
  items: 'wild',
  foeItem: null,
  trainer: undefined,
  lastEnemy: false,
  versusTitle: '',
  versusFoe: undefined,
  untracked: false,
})

const emit = defineEmits<{
  (e: 'end', result: 'win' | 'lose' | 'draw'): void
  (e: 'capture'): void
  (e: 'foeItemUsed'): void
}>()

const { t } = useI18n()

const dex = useShlagedexStore()
const disease = useDiseaseStore()
const zone = useZoneStore()
const multiExp = useMultiExpStore()
const audio = useAudioStore()
const feedback = useBattleFeedbackStore()
const game = useGameStore()
const kingPotion = useKingPotionStore()
const throws = useThrowStore()
const inventory = useInventoryStore()
/** Ce que le pied autorise, ou rien là où les objets sont interdits. */
const dockMode = computed(() => props.items === 'forbidden'
  ? null
  : props.items)
/** Objets interdits ou rien à lancer : pas de pied sous la carte du joueur. */
const hasItems = computed(() => !!dockMode.value
  && ((dockMode.value === 'king' && kingPotion.power > 0)
    || throwables.some(item => (inventory.items[item.id] ?? 0) > 0)))
// Rien ne suit le joueur là où les objets sont interdits.
if (props.items === 'forbidden')
  throws.clearEffects()
watch(() => zone.current.id, () => throws.clearEffects())
const travel = useZoneTravelStore()

/** Tant que cette clef ne change pas, notre Shlagémon reste sur le terrain d'un combat à l'autre. */
const fieldKey = () => `${props.player.id}|${props.trainer?.id ?? 'wild'}|${zone.current.id}`
/** De retour d'un voyage sur la carte : on relance la ball, même sur la même zone. */
const landed = Date.now() - travel.arrivalAt < 1500
if (landed)
  travel.arrivalAt = 0
/** Le combat s'ouvre par notre ball (première arrivée, nouvelle zone, dresseur). */
const openWithBall = canPace() && (landed || Boolean(props.versusTitle) || !isOnField(fieldKey()))
/** Temps mort : personne ne frappe tant que la transition n'est pas jouée. */
const holding = ref(openWithBall)
/** Entrée en jeu de notre Shlagémon : la ball vole, puis il en sort. */
const deploy = ref<'ball' | 'out' | null>(openWithBall ? 'ball' : null)
/**
 * Un seul verdict par combat : la fin de l'animation et son minuteur de secours
 * peuvent tous deux arriver, et la scène reste maintenant à l'écran entre les deux.
 */
let settled = false
/** Jeton de la transition en cours : une nouvelle annule la précédente. */
let holdToken = 0
onBeforeUnmount(() => {
  holdToken++
})

/** Face-à-face annoncé avant que notre ball ne parte. */
const versusAgainst = computed(() => props.versusFoe ?? props.trainer)
const versus = ref(openWithBall && Boolean(props.versusTitle && (props.versusFoe ?? props.trainer)))

/** Le rideau du « VS » s'ouvre : notre ball part déjà. */
const versusLeaving = ref(false)
const versusOpenMs = computed(() => BATTLE_PAUSE.versusOpen * Math.min(1, Math.max(0.6, props.tickDelay / 1000)))
const trainerActor = ref<{ $el: HTMLElement } | null>(null)
const versusLanding = () => trainerActor.value?.$el.querySelector<HTMLElement>('.actor-sprite') ?? null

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

const enemyShinyOwned = computed<boolean>(() => {
  const enemy = displayedEnemy.value
  return enemy
    ? dex.shlagemons.some(m => m.base.id === enemy.base.id && hasShiny(m))
    : false
})

const playerMaxHp = computed(() => dex.maxHp(displayedPlayer.value))
const enemyMaxHp = computed(() => dex.maxHp(displayedEnemy.value))
const enemyTint = computed(() => displayedEnemy.value.base.types[0]?.color)
const capturing = ref(false)
/**
 * Ennemi parti dans la ball : son sprite reste masqué jusqu'à l'arrivée du suivant
 * (l'XP, et parfois une évolution, se jouent entre les deux).
 */
const caughtEnemyId = ref<string | null>(null)
/**
 * Points d'entrée d'un nouvel ennemi, toujours depuis le bord droit (décalage en % de sa
 * zone, inclinaison) : tout droit, d'en haut, d'en bas, en piqué. Même durée pour tous.
 */
const ENTRANCES = [
  { x: '90%', y: '0%', tilt: '0deg' },
  { x: '85%', y: '-28%', tilt: '10deg' },
  { x: '85%', y: '24%', tilt: '-10deg' },
  { x: '55%', y: '-55%', tilt: '18deg' },
]
let lastEntrance = -1
/** Variables CSS de l'entrée de l'ennemi affiché : jamais deux fois la même d'affilée. */
const enemyEntrance = computed(() => {
  void displayedEnemy.value.id
  let index = Math.floor(Math.random() * (ENTRANCES.length - 1))
  if (index >= lastEntrance)
    index++
  lastEntrance = index % ENTRANCES.length
  const { x, y, tilt } = ENTRANCES[lastEntrance]
  return { '--in-x': x, '--in-y': y, '--in-tilt': tilt }
})
/** Parcours de découverte des gestes : compte les victoires et captures. */
const motionOnboarding = useMotionOnboardingStore()
/** Le combat ou la capture en cours a été lancé par un geste (pour la question « tu gardes ? »). */
let fightHitByGesture = false
let captureByGesture = false
const captureRef = ref<{ open: () => void } | null>(null)
const croa = useSpaceCroaStore()
const ballStore = useBallStore()
/** Croa de l'espace : vrai tant qu'il lance seul les balles sur l'ennemi affiché. */
let croaActive = false
let croaTimer: ReturnType<typeof setTimeout> | undefined
/** Étape de la tentative de capture, affichée sur la carte de l'ennemi. */
const captureState = ref<CaptureState | null>(null)
/**
 * Verrou global « capture en cours » : de l'envol de la ball au verdict, aucun autre
 * combat ni ennemi ne démarre (voir Main.vue et useBattleCore).
 */
const battleStore = useBattleStore()
watch(captureState, (state) => {
  battleStore.captureBusy = state !== null
}, { flush: 'sync' })
onBeforeUnmount(() => {
  battleStore.captureBusy = false
})

/** Le temps de lire « Attrapé » avant que la carte ne parte dans la ball. */
const CARD_CAUGHT_MS = 480
const suckedEnemyId = ref<string | null>(null)
const { start: suckEnemyCard, stop: cancelSuck } = useTimeoutFn(
  () => (suckedEnemyId.value = displayedEnemy.value.id),
  CARD_CAUGHT_MS,
  { immediate: false },
)
watch(() => captureState.value?.phase, (phase) => {
  if (phase === 'caught')
    suckEnemyCard()
})
watch(() => displayedEnemy.value.id, () => cancelSuck())

/** Une ball est en jeu, de son envol au verdict. */
const captureBusy = computed(() => capturing.value || captureState.value !== null)

/** L'extension de capture n'existe que face à un sauvage capturable. */
const showCapture = computed(() => props.captureEnabled && props.captureLock !== 'trainer')

/**
 * Possession de l'espèce ennemie, affichée près de son nom : seulement quand la
 * capture est possible (jamais face à un dresseur ou un roi).
 */
const enemyOwnership = computed<InfoCardOwnership | null>(() => {
  const enemy = displayedEnemy.value
  if (!showOwnedBall.value || props.captureLock === 'trainer' || !enemy)
    return null
  const same = dex.shlagemons.filter(m => m.base.id === enemy.base.id)
  if (!same.length)
    return { owned: false }
  const anomaly = useAnomalyStore()
  const outcome = getDuplicateOutcome(enemy, dex.shlagemons, anomaly.maxRarity, anomaly.levelLossPerRarity)
  const mine = same[0]
  return {
    owned: true,
    shiny: same.some(m => hasShiny(m)),
    rarity: Math.max(...same.map(m => m.rarity)),
    level: Math.max(...same.map(m => m.lvl)),
    count: same.reduce((sum, m) => sum + (m.captureCount ?? 1), 0),
    after: outcome?.kind === 'rarity'
      ? { rarity: mine.rarity + outcome.gain, level: mine.lvl + outcome.levelDelta }
      : undefined,
  }
})

const enemyStatus = computed<{ label: string, kind: 'new' | 'gold' } | null>(() => {
  if (displayedEnemy.value.isUltra) {
    return {
      label: t('components.battle.Round.status.ultra'),
      kind: 'gold',
    }
  }
  if (!enemyOwnership.value)
    return null
  const mon = displayedEnemy.value
  if (mon.isShiny && !enemyShinyOwned.value) {
    return {
      label: t('components.battle.Round.status.shiny'),
      kind: 'gold',
    }
  }
  if (!enemyCaptured.value) {
    return {
      label: t('components.battle.Round.status.new'),
      kind: 'new',
    }
  }
  if (getCaptureInterest(mon, dex.shlagemons, useAnomalyStore().maxRarity) === 'rarity') {
    return {
      label: t('components.battle.Round.status.rarity'),
      kind: 'gold',
    }
  }
  return null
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
  enemyHeal,
  playerEffect,
  enemyEffect,
  playerVariant,
  enemyVariant,
  battleActive,
  startBattle: coreStartBattle,
  prepareBattle,
  stopBattle,
  attack,
  syncEnemyHp,
  grenadeAmount,
  foeGrenade,
} = useBattleCore({
  createEnemy: () => props.enemy,
  tickDelay: () => props.tickDelay,
  damageMultiplier: () => props.damageMultiplier,
})

/** Time of the last fight start, used to hide the automatic full heal. */
let lastBattleStart = 0

const playerBar = computed<{ kind: InfoCardBarKind, value: number, label: string }>(() => {
  const mon = displayedPlayer.value
  if (!props.showXpBar)
    return { kind: 'none', value: 0, label: '' }
  const value = mon.lvl >= useAnomalyStore().maxLevel
    ? 100
    : Math.min(100, mon.xp / xpForLevel(mon.lvl) * 100)
  return {
    kind: 'xp',
    value,
    label: t('components.battle.Round.xp', {
      n: Math.round(value),
    }),
  }
})

/**
 * Difficulté du combat pour ton Shlagémon actif contre l'ennemi affiché.
 * Se recalcule quand les PV, les stats, les bonus ou le duo changent.
 */
const difficulty = computed(() => {
  const player = displayedPlayer.value
  const enemy = displayedEnemy.value
  const { playerHit, enemyHit } = duelHits({
    player: {
      attack: dex.effectiveAttack(player),
      defense: dex.effectiveDefense(player),
      types: player.base.types.map(type => type.id),
      shiny: player.isShiny,
      critChance: implantCritChance(player.implants?.crit),
    },
    enemy: {
      attack: enemy.attack,
      defense: enemy.defense,
      types: enemy.base.types.map(type => type.id),
      shiny: enemy.isShiny,
    },
    globalBonus: 1 + dex.bonusPercent / 100,
    musicBonus: audio.isMusicEnabled ? 1.1 : 1,
    tempo: combatTempo(enemy.lvl),
  })
  return estimateDifficulty({
    playerHit: playerHit * props.damageMultiplier,
    enemyHit: enemyHit * props.damageMultiplier,
    playerHp: playerHp.value,
    playerMaxHp: playerMaxHp.value,
    enemyHp: enemyHp.value > 0 || enemyFainted.value
      ? enemyHp.value
      : enemy.hpCurrent,
    tickMs: props.tickDelay,
  })
})

/** Réactions des cartes : une clé qui change relance l'animation de contour. */
const playerReaction = ref<InfoCardReaction>('damage')
const playerReactionKey = ref(0)
const enemyReaction = ref<InfoCardReaction>('damage')
const enemyReactionKey = ref(0)

function reactPlayer(kind: InfoCardReaction) {
  playerReaction.value = kind
  playerReactionKey.value++
}
function reactEnemy(kind: InfoCardReaction) {
  enemyReaction.value = kind
  enemyReactionKey.value++
}

let lastRefillAt = 0
/** Part des PV à rendre pour que le soin s'entende : en dessous, il reviendrait à chaque combat. */
const REFILL_HEARD = 0.25
function playRefill(restored: number) {
  reactPlayer('heal')
  // Soin de victoire et gain de niveau arrivent coup sur coup : un seul bruitage.
  if (restored >= playerMaxHp.value * REFILL_HEARD && Date.now() - lastRefillAt > 700)
    audio.playSynthSfx('hpRefill')
  lastRefillAt = Date.now()
}
/** Fin de la fenêtre où la réaction de la potion du roi prime sur les réactions ordinaires. */
let potionUntil = 0
/** Effet de la potion du roi en cours (sur le joueur pour un soin, sur l'ennemi pour des dégâts). */
const potionFx = ref<{ id: number, kind: 'heal' | 'hit', amount: number } | null>(null)
const { start: hidePotionFx } = useTimeoutFn(() => (potionFx.value = null), 1900, { immediate: false })

watch(playerHp, (hp, old) => {
  if (hp < old)
    reactPlayer('damage')
  else if (hp > old && Date.now() >= potionUntil && battleActive.value && Date.now() - lastBattleStart >= 150)
    reactPlayer('heal')
  // Entre deux combats : notre Shlagémon se refait une santé, ça s'entend.
  else if (hp > old && old > 0 && !battleActive.value && !deploy.value && !playerFainted.value && canPace())
    playRefill(hp - old)
})
watch(enemyHp, (hp, old) => {
  if (hp < old)
    reactEnemy('damage')
})
// Plus gros coup : seulement entre deux mesures du même ennemi.
watch(() => [displayedEnemy.value.id, enemyHp.value] as const, ([id, hp], [oldId, old]) => {
  if (id === oldId && hp < old)
    useStatsStore().recordHit(displayedPlayer.value.id, Math.round(old - hp))
})
watch(() => displayedPlayer.value.xp + displayedPlayer.value.lvl * 1e9, (next, prev) => {
  if (next > prev)
    reactPlayer('xp')
})
// Publie l'état du combat pour le bandeau affiché quand un outil passe en plein écran.
const hud = useBattleHudStore()
watchEffect(() => {
  hud.publish({
    player: { mon: displayedPlayer.value, hp: playerHp.value, maxHp: playerMaxHp.value },
    enemy: { mon: displayedEnemy.value, hp: enemyHp.value, maxHp: enemyMaxHp.value },
    capturing: capturing.value,
  })
})
onBeforeUnmount(() => hud.clear())
watch(capturing, (val) => {
  if (val)
    reactEnemy('capture')
})

/** Manual hits shown where the player tapped. */
const { entries: clickPops, push: pushClickPop, clear: clearClickPops } = useTimedEntries<Omit<ClickPop, 'id'>>(700, 6)
/** Incremented on each landed manual hit. */
const enemyClickHitKey = ref(0)
/** The enemy recoils on manual hits and on the player's auto-attacks. */
const enemyHitKey = computed(() => enemyClickHitKey.value + playerAttackKey.value)

/** Dernier événement du combat, relayé au dresseur pour qu'il réagisse. */
const trainerEvent = ref<{ kind: 'start' | 'hit' | 'hurt' | 'ko' | 'you' | 'lose', key: number }>()
let trainerEventKey = 0
function pushTrainerEvent(kind: 'hit' | 'hurt' | 'ko' | 'you' | 'lose') {
  if (props.trainer)
    trainerEvent.value = { kind, key: ++trainerEventKey }
}
watch(enemyAttackKey, () => pushTrainerEvent('hit'))
watch(enemyHitKey, () => pushTrainerEvent('hurt'))
watch(enemyFainted, v => v && pushTrainerEvent(props.lastEnemy ? 'lose' : 'ko'))
watch(playerFainted, v => v && pushTrainerEvent('you'))
/**
 * Damage of the latest manual hits, already displayed by `BattleClickPops`:
 * the matching HP drops are not shown a second time under the enemy name.
 */
const clickDamageQueue: number[] = []

function skipEnemyFloating(delta: number): boolean {
  if (delta < 0 && clickDamageQueue[0] === -delta) {
    clickDamageQueue.shift()
    return true
  }
  return false
}

watch(enemyHeal, (heal) => {
  if (heal)
    reactEnemy('potion-heal')
})

const enemyEffects = computed(() => enemyKitEffects(displayedEnemy.value))

/**
 * Face à un sauvage, le filet passe même combat arrêté (ball en vol, Croa qui
 * enchaîne) ; ailleurs il suit les autres objets.
 */
const netBusy = computed(() => enemyHp.value <= 0 || playerHp.value <= 0
  || captureState.value?.phase === 'caught'
  || (!showCapture.value && !battleActive.value))

const grenadeBlast = computed(() => grenadeAmount(true))
const enemyTags = computed(() => [
  ...(throws.foeShield?.id === displayedEnemy.value.id
    ? [
        {
          id: 'foe-lid',
          icon: 'i-shlag:lid',
          value: String(throws.foeShield.hits),
          label: t('data.items.throwables.lid.name'),
        },
      ]
    : []),
  ...(throws.foeKebab === displayedEnemy.value.id
    ? [
        {
          id: 'foe-kebab',
          icon: 'i-shlag:kebab',
          value: '1',
          label: t('data.items.throwables.kebab.name'),
        },
      ]
    : []),
  ...(throws.netted === displayedEnemy.value.id
    ? [
        {
          id: 'net',
          icon: 'i-shlag:net',
          value: t('components.battle.ItemDock.value.net'),
          label: t('data.items.throwables.net.name'),
        },
      ]
    : []),
  ...(throws.graded === displayedEnemy.value.id
    ? [
        {
          id: 'diploma',
          icon: 'i-shlag:diploma',
          value: t('components.battle.ItemDock.value.diploma'),
          label: t('data.items.throwables.diploma.name'),
        },
      ]
    : []),
])
const playerTags = computed(() => [
  ...(throws.shield
    ? [
        {
          id: 'lid',
          icon: 'i-shlag:lid',
          value: String(throws.shield),
          label: t('data.items.throwables.lid.name'),
        },
      ]
    : []),
  ...(throws.kebab
    ? [
        {
          id: 'kebab',
          icon: 'i-shlag:kebab',
          value: '1',
          label: t('data.items.throwables.kebab.name'),
        },
      ]
    : []),
])

/** Grenade : les PV partent à l'arrivée ; le Croa garde son ennemi à 1 PV. */
function onThrowHit(amount: number) {
  const target = displayedEnemy.value
  const floor = battleStore.sparedId === target.id
    ? 1
    : 0
  const damage = Math.min(throws.foeAbsorb(target.id, amount, target.hpCurrent), target.hpCurrent - floor)
  if (damage <= 0 || !battleActive.value)
    return
  target.hpCurrent -= damage
  clickDamageQueue.push(damage)
  enemyClickHitKey.value++
  reactEnemy('crit')
  syncEnemyHp()
}

watch(() => kingPotion.lastResult, (r) => {
  if (!r)
    return
  potionUntil = Date.now() + 400
  potionFx.value = r
  hidePotionFx()
  if (r.kind === 'heal') {
    reactPlayer('potion-heal')
    return
  }
  clickDamageQueue.push(r.amount)
  reactEnemy('potion-hit')
  enemyClickHitKey.value++
  syncEnemyHp()
})

/** Hide the automatic full heal applied between two fights (not a real heal). */
function skipPlayerFloating(delta: number): boolean {
  if (delta > 0 && Date.now() < potionUntil)
    return true
  return delta > 0 && (!battleActive.value || Date.now() - lastBattleStart < 150)
}

/**
 * Manual hit at a point of the enemy area (px, relative to it): applies the
 * damage, then plays the hit feedback (number, ring, recoil, sound).
 */
/** Série de coups manuels (clic ou secousse) : tous les 3 coups rapprochés, un gros coup. */
let hitStreak = 0
let lastHitAt = 0
function performClickAttack(x: number, y: number) {
  const before = enemyHp.value
  const range = clickDamageRange(dex.averageLevel, dex.maxHp(displayedEnemy.value))
  attack()
  const damage = before - enemyHp.value
  if (damage <= 0)
    return
  const now = Date.now()
  hitStreak = now - lastHitAt < 700
    ? hitStreak + 1
    : 1
  lastHitAt = now
  const big = hitStreak % 3 === 0
  if (big)
    vibrate([18, 14, 30])
  clickDamageQueue.push(damage)
  if (clickDamageQueue.length > 3)
    clickDamageQueue.shift()
  pushClickPop({
    x,
    y,
    amount: damage,
    power: clickPower(damage, range),
    big,
  })
  enemyClickHitKey.value++
  feedback.registerClick()
  audio.playSynthSfx(big ? 'hitClickBig' : 'hitClick')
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

/** Reprise différée du combat après une capture ratée (un seul minuteur, jamais cumulé). */
let resumeTimer: ReturnType<typeof setTimeout> | undefined
function clearResumeTimer() {
  if (resumeTimer !== undefined) {
    clearTimeout(resumeTimer)
    resumeTimer = undefined
  }
}
onBeforeUnmount(clearResumeTimer)

/** Arrêt du combat par la capture : annule aussi une reprise encore en attente. */
function stopBattleForCapture() {
  clearResumeTimer()
  stopBattle()
}

function stopCroa() {
  croaActive = false
  battleStore.sparedId = null
  if (croaTimer)
    clearTimeout(croaTimer)
  croaTimer = undefined
}
onBeforeUnmount(stopCroa)

function croaNoBallToast() {
  toast.info(t('components.battle.Round.croa.empty'), { category: 'combat', level: 1 })
}

/** Le Croa renonce (plus de balle adaptée) : le combat normal reprend. */
function croaGiveUp() {
  stopCroa()
  croaNoBallToast()
  startBattle()
}

/** Une tentative du Croa : choisit la balle, la lance, et vérifie qu'elle est partie. */
function croaStep() {
  croaTimer = undefined
  if (!croaActive || !showCapture.value)
    return
  const enemy = displayedEnemy.value
  const ball = croa.pickBall(enemy)
  if (!ball) {
    croaGiveUp()
    return
  }
  ballStore.equip(ball.id as BallId)
  nextTick(() => {
    captureRef.value?.open()
    // Rien n'est parti (badge manquant, ennemi K.O.) : on ne boucle pas.
    nextTick(() => {
      if (croaActive && !captureState.value)
        croaGiveUp()
    })
  })
}

/**
 * À l'arrivée d'un ennemi : si le Croa le retient et peut vraiment lancer (badge et balle
 * adaptée), le combat se joue normalement mais l'ennemi ne peut pas tomber sous 1 PV.
 */
function engageCroa() {
  stopCroa()
  if (!showCapture.value || !croa.matches(displayedEnemy.value))
    return
  const enemy = displayedEnemy.value
  if (enemy.lvl > usePlayerStore().captureLevelCap || !croa.pickBall(enemy)) {
    croaNoBallToast()
    return
  }
  battleStore.sparedId = enemy.id
}

/** L'ennemi retenu est tombé à 1 PV : le Croa arrête le combat et lance ses balles. */
watch(enemyHp, (hp) => {
  if (croaActive || hp !== 1 || !battleActive.value || battleStore.sparedId !== displayedEnemy.value.id)
    return
  croaActive = true
  stopBattle()
  // Le temps de voir la barre tomber avant le premier lancer.
  croaTimer = setTimeout(croaStep, 700)
})

function startBattle() {
  // Capture en cours : la reprise est faite par onCaptureEnd (échec) ou par le nouvel ennemi (succès).
  // Croa engagé : aucun combat tant qu'il n'a pas capturé ou renoncé.
  if (captureState.value || croaActive)
    return
  if (holding.value) {
    dex.setActiveShlagemon(displayedPlayer.value)
    prepareBattle(displayedEnemy.value)
    return
  }
  clearResumeTimer()
  lastBattleStart = Date.now()
  clickDamageQueue.length = 0
  clearClickPops()
  fightHitByGesture = false
  settled = false
  dex.setActiveShlagemon(displayedPlayer.value)
  coreStartBattle(displayedEnemy.value)
}

function emitResult(result: 'win' | 'lose' | 'draw') {
  emit('end', result)
}

function handleEnd() {
  if (settled)
    return
  settled = true
  const win = enemyHp.value <= 0 && playerHp.value > 0
  const lose = playerHp.value <= 0 && enemyHp.value > 0
  if (!props.untracked) {
    useStatsStore().recordFight(displayedPlayer.value.id, displayedEnemy.value, win
      ? 'win'
      : lose ? 'lose' : 'draw')
  }
  if (win) {
    dex.recordDefeat(displayedPlayer.value, displayedEnemy.value)
    if (!props.untracked)
      motionOnboarding.registerKill(fightHitByGesture)
    fightHitByGesture = false
    emitResult('win')
  }
  else if (lose) {
    emitResult('lose')
  }
  else {
    emitResult('draw')
  }
}

async function onCaptureEnd(success: boolean) {
  const viaGesture = captureByGesture
  captureByGesture = false
  if (success && props.enemy) {
    // Avant le premier `await` : sinon le mon capturé se réaffiche le temps d'une image.
    caughtEnemyId.value = displayedEnemy.value.id
    useStatsStore().recordFight(dex.activeShlagemon?.id, props.enemy, 'capture')
    motionOnboarding.registerCapture(viaGesture)
    notifyAchievement({ type: 'capture', shiny: props.enemy.isShiny, ultra: !!props.enemy.isUltra })
    useQuestsStore().trackDaily({ kind: 'capture' })
    useVillageFStore().trackCapture(useZoneStore().current.id)
    if (props.enemy.isUltra)
      ultraShinySfx()
    if (dex.activeShlagemon) {
      const xp = dex.xpGainForLevel(props.enemy.lvl)
      const shlagpur = useAnomalyStore().active
        ? shlagpurForCapture(props.enemy.lvl, props.enemy.rarity, useResistanceStore().shlagpurPct, isFachHour(props.enemy), !!props.enemy.isUltra, useResistanceStore().masteryFactor)
        : 0
      if (shlagpur > 0)
        game.addShlagpur(shlagpur)
      feedback.pushReward(0, dex.effectiveXpGain(dex.activeShlagemon, multiExp.keptXp(xp), props.enemy.lvl), shlagpur)
      await dex.gainXp(dex.activeShlagemon, multiExp.keptXp(xp), undefined, undefined, props.enemy.lvl)
      await multiExp.distribute(xp, props.enemy.lvl)
    }
    stopCroa()
    emit('capture')
    showConfetti.value = true
    useTimeoutFn(() => (showConfetti.value = false), 800)
  }
  else {
    notifyAchievement({ type: 'tally', key: 'ballfail' })
    // Capture ratée : le Croa relance seul, sinon les attaques reprennent après une courte pause.
    clearResumeTimer()
    if (croaActive) {
      croaTimer = setTimeout(croaStep, CAPTURE_FAIL_PAUSE_MS)
      return
    }
    resumeTimer = setTimeout(() => {
      resumeTimer = undefined
      startBattle()
    }, CAPTURE_FAIL_PAUSE_MS)
  }
}

const pause = (ms: number) => battlePause(ms, props.tickDelay)
/** PV que notre Shlagémon aura au prochain coup (un K.O. repart à fond). */
function readyHp(): number {
  const mon = displayedPlayer.value
  return mon.hpCurrent > 0
    ? mon.hpCurrent
    : dex.maxHp(mon)
}

/** La ball vole, s'ouvre, le Shlagémon sort et sa vie remonte. Faux si une autre transition a pris la main. */
async function throwBall(token: number): Promise<boolean> {
  deploy.value = 'ball'
  enterField(fieldKey())
  audio.playSynthSfx('capThrow', 'combat')
  await battlePause(BATTLE_PAUSE.throw)
  if (token !== holdToken)
    return false
  deploy.value = 'out'
  playerHp.value = readyHp()
  audio.playSynthSfx('ballOpen')
  await battlePause(BATTLE_PAUSE.appear)
  return token === holdToken
}

function release() {
  // Une transition interrompue n'a pas forcément posé le dernier adversaire.
  displayedEnemy.value = props.enemy
  deploy.value = null
  holding.value = false
  startBattle()
}

/**
 * Temps mort avant l'adversaire suivant : on laisse voir qui est tombé, le nouveau
 * arrive, puis notre Shlagémon revient (ball) ou se refait une santé.
 */
async function intermission(fallen: 'enemy' | 'player' | null) {
  const token = ++holdToken
  holding.value = true
  if (fallen) {
    await pause(fallen === 'player'
      ? BATTLE_PAUSE.playerKo
      : BATTLE_PAUSE.enemyKo)
    if (token !== holdToken)
      return
  }
  const needsBall = fallen === 'player' || !isOnField(fieldKey())
  // Avant de remettre les compteurs à zéro : sinon le K.O. réapparaît une image.
  if (needsBall)
    deploy.value = 'ball'
  displayedPlayer.value = props.player
  displayedEnemy.value = props.enemy
  startBattle()
  engageCroa()
  // La ball adverse ne s'entend que seule : par-dessus la nôtre et l'annonce, ça ferait bouillie.
  if (props.trainer && !needsBall)
    audio.playSynthSfx('ballOpen')
  if (needsBall) {
    if (!await throwBall(token))
      return
  }
  else {
    deploy.value = null
    await pause(BATTLE_PAUSE.arrive)
  }
  if (token === holdToken)
    release()
}

/** Changement de Shlagémon, ou tout premier envoi : par la ball. */
async function sendOut() {
  const token = ++holdToken
  holding.value = true
  // Une relève entre debout : sans cela, elle héritait du K.O. de celui qu'elle remplace.
  prepareBattle(displayedEnemy.value)
  if (await throwBall(token))
    release()
}
/** L'entrée « VS », puis son ouverture, pendant laquelle la ball part. */
async function faceOff() {
  const token = ++holdToken
  audio.playSynthSfx('versus')
  await pause(BATTLE_PAUSE.versus)
  if (token !== holdToken) {
    versus.value = false
    return
  }
  versusLeaving.value = true
  // La ball part à mi-course, quand notre camp a découvert le terrain.
  const opened = pause(BATTLE_PAUSE.versusOpen)
  await pause(BATTLE_PAUSE.versusOpen / 2)
  if (token === holdToken)
    sendOut()
  await opened
  versus.value = false
}

onMounted(() => {
  if (versus.value)
    faceOff()
  else if (openWithBall)
    sendOut()
  else
    enterField(fieldKey())
})

watch(
  () => props.enemy.id,
  (id, oldId) => {
    if (id === oldId)
      return
    const fallen = playerFainted.value
      ? 'player'
      : enemyFainted.value ? 'enemy' : null
    stopCroa()
    stopBattle()
    // Notre ball est déjà en l'air (changement de Shlagémon, qui relance la rencontre) :
    // on change l'adversaire sans l'interrompre.
    if (deploy.value && !fallen) {
      displayedEnemy.value = props.enemy
      startBattle()
      engageCroa()
      return
    }
    // Premier affichage, capture (déjà assez longue) ou changement en cours de combat : sans attendre.
    if (oldId !== undefined && canPace() && (holding.value || fallen || !isOnField(fieldKey()))) {
      intermission(fallen)
      return
    }
    displayedEnemy.value = props.enemy
    startBattle()
    engageCroa()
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
      // Verdict pas encore rendu : la relève attend la fin de la chute.
      if (!settled) {
        nextPlayer.value = val
        return
      }
      // Relève désignée après le verdict (duel de cartes, duo, boss final) :
      // elle entre face au même adversaire, qui ne bouge pas.
      displayedPlayer.value = val
      if (canPace())
        sendOut()
      else
        startBattle()
    }
    // Adversaire tombé : le changement se fera avec le suivant (voir `intermission`).
    else if (!enemyFainted.value || !canPace()) {
      stopBattle()
      const swapped = val.id !== displayedPlayer.value.id
      displayedPlayer.value = val
      if (swapped && canPace())
        sendOut()
      else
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
    if (canPace())
      sendOut()
    else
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
  if (val) {
    leaveField()
    startPlayerFaintFallback()
  }
  else {
    stopPlayerFaintFallback()
  }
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

/**
 * Gestes au mouvement du téléphone (réglage Paramètres) : un lancer jette la ball,
 * chaque aller-retour d'une secousse frappe (sans le throttle du doigt : la cadence
 * suit le poignet). Mêmes actions que les boutons : la capture garde ses verrous
 * et son cooldown. Chaque coup joue la même animation d'impact que le clic.
 */
const accessibility = useAccessibilityStore()
function onMotionGesture(kind: 'throw' | 'hit') {
  if (kind === 'throw') {
    if (!accessibility.motionThrowEnabled || !showCapture.value || capturing.value || playerHp.value <= 0 || enemyHp.value <= 0)
      return
    vibrate(HAPTIC.commit)
    captureByGesture = true
    captureRef.value?.open()
    return
  }
  if (!accessibility.motionHitEnabled || !canClickAttack.value || capturing.value || !enemyArea.value)
    return
  fightHitByGesture = true
  vibrate(12)
  const rect = enemyArea.value.getBoundingClientRect()
  performClickAttack(rect.width / 2 + (Math.random() - 0.5) * rect.width * 0.4, rect.height / 2 + (Math.random() - 0.5) * rect.height * 0.3)
}
useMotionGestures({
  enabled: () => accessibility.motionControls,
  sensitivity: () => accessibility.motionSensitivity,
  onGesture: onMotionGesture,
})

/** Départ des cartes d'infos : K.O. des deux côtés, capture côté adverse. */
const enemyCardExit = computed(() => {
  const id = displayedEnemy.value.id
  if (enemyFainted.value)
    return 'ko'
  return suckedEnemyId.value === id || caughtEnemyId.value === id
    ? 'captured'
    : null
})
const playerCardExit = computed(() => {
  if (deploy.value === 'ball')
    return 'away'
  return playerFainted.value ? 'ko' : null
})

/** Sous ce seuil de PV, le cœur de notre Shlagémon s'emballe. */
const CRITICAL_HP = 0.2
const HEARTBEATS = 6
const critical = computed(() => playerHp.value > 0
  && playerHp.value < playerMaxHp.value * CRITICAL_HP
  && !holding.value
  && !playerFainted.value)
/** Quelques battements à l'entrée dans le rouge : en continu, ça userait les nerfs. */
let beatsLeft = HEARTBEATS
const { pause: stopHeart, resume: startHeart } = useIntervalFn(() => {
  if (beatsLeft <= 0) {
    stopHeart()
    return
  }
  if (!battleActive.value || (typeof document !== 'undefined' && document.hidden))
    return
  beatsLeft--
  audio.playSynthSfx('heartbeat')
}, 900, { immediate: false })
watch(critical, (value) => {
  if (value)
    startHeart()
  else
    stopHeart()
}, { immediate: true })
// Le compte repart une fois sorti du rouge, ou avec un autre Shlagémon.
watch(() => [displayedPlayer.value.id, playerHp.value >= playerMaxHp.value * CRITICAL_HP] as const, () => {
  beatsLeft = HEARTBEATS
  if (critical.value)
    startHeart()
})

const sceneEl = ref<HTMLElement | null>(null)
/** Emplacement du raccourci de capture, au-dessus de la carte du joueur (mobile). */
const shortcutEl = ref<HTMLElement | null>(null)
const playerArea = ref<HTMLElement | null>(null)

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
  <!--
    Structure : l'entête (rail, bandeau de zone) est DANS LE FLUX au-dessus de la scène ;
    tout ce qui est positionné de façon absolue vit dans `.stage`, donc ne peut jamais
    passer sous l'entête, quelle que soit sa hauteur.
  -->
  <div ref="sceneEl" class="scene relative min-h-0 w-full flex flex-1 flex-col overflow-hidden rounded-lg" :class="{ 'has-trainer': props.trainer }">
    <BattleSceneBackground :zone-id="zone.current.id" :tint="enemyTint" />

    <div class="relative z-20 flex-none">
      <slot name="header" />
    </div>

    <div class="stage relative min-h-0 flex-1">
      <FestivalEggs />
      <div v-if="showConfetti" class="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
        <div class="confetti">
          🎉
        </div>
      </div>

      <!-- Ennemi : haut droite. Toute la zone est cliquable pour attaquer. -->
      <div
        ref="enemyArea"
        class="zone-enemy"
        @click="onClick"
        @mousemove="onMouseMove"
        @mouseenter="onMouseEnter"
        @mouseleave="onMouseLeave"
      >
        <Transition name="foe" mode="out-in" appear>
          <div
            :key="displayedEnemy?.id"
            class="enemy-wrap relative h-full w-full"
            :class="{ 'is-capturing': capturing || caughtEnemyId === displayedEnemy?.id }"
            :style="enemyEntrance"
          >
            <BattleShlagemon
              :mon="displayedEnemy"
              :hp="enemyHp"
              :fainted="enemyFainted"
              :flash="flashEnemy"
              :hit-key="enemyHitKey"
              :lunge-key="enemyAttackKey"
              :skip-floating="skipEnemyFloating"
              class="h-full w-full"
              @faint-end="onEnemyFaintEnd"
            />
            <BattleToast v-if="enemyEffect" :message="enemyEffect" :variant="enemyVariant" />
          </div>
        </Transition>
        <BattleNetCage
          v-if="throws.netted === displayedEnemy.id && caughtEnemyId !== displayedEnemy.id && enemyHp > 0"
          :key="displayedEnemy.id"
          :tight="capturing"
        />
        <BattleClickPops :entries="clickPops" />
        <BattlePotionFx v-if="potionFx?.kind === 'hit'" :key="potionFx.id" kind="hit" :amount="potionFx.amount" />
        <BattleRewardPops />
        <BattleTapHint v-if="canClickAttack && feedback.showTapHint" />
        <BattleAttackCursor
          v-if="canClickAttack && showAttackCursor"
          :x="cursorX"
          :y="cursorY"
          :clicked="cursorClicked"
        />
      </div>

      <!-- Joueur : bas gauche. -->
      <div ref="playerArea" class="zone-player">
        <span v-if="deploy === 'ball' && (!versus || versusLeaving)" class="deploy-ball" aria-hidden="true"><BallIcon class="h-12 w-12" /></span>
        <span v-else-if="deploy === 'out'" class="deploy-flash" aria-hidden="true" />
        <Transition name="fade-scale" mode="out-in">
          <div :key="displayedPlayer?.id" class="relative h-full w-full" :class="deploy ? `deploy-${deploy}-mon` : ''">
            <BattleShlagemon
              :mon="displayedPlayer"
              :hp="playerHp"
              :fainted="playerFainted"
              :flash="flashPlayer"
              :skip-floating="skipPlayerFloating"
              :hit-key="enemyAttackKey"
              :lunge-key="playerAttackKey"
              flipped
              :disease="disease.active"
              :disease-remaining="disease.remaining"
              belongs-to-player
              class="h-full w-full"
              @faint-end="onPlayerFaintEnd"
            />
            <BattleToast v-if="playerEffect" :message="playerEffect" :variant="playerVariant" />
            <BattlePotionFx v-if="potionFx?.kind === 'heal'" :key="potionFx.id" kind="heal" :amount="potionFx.amount" />
          </div>
        </Transition>
      </div>

      <BattleTrainerActor v-if="props.trainer" ref="trainerActor" :offstage="versus" :character="props.trainer" :corrupted="props.trainerCorrupted" :event="trainerEvent" />

      <BattleVersusIntro
        v-if="versus && versusAgainst"
        :title="props.versusTitle"
        :mon="displayedPlayer"
        :trainer="versusAgainst"
        :leaving="versusLeaving"
        :open-ms="versusOpenMs"
        :landing="versusLanding"
      />

      <BattleInfoCard
        class="card-enemy"
        side="enemy"
        animated
        :exit="enemyCardExit"
        :suck-target="enemyArea"
        :mon="displayedEnemy"
        :hp="enemyHp"
        :max-hp="enemyMaxHp"
        color="#ef4444"
        :status-label="enemyStatus?.label"
        :status-kind="enemyStatus?.kind"
        :ownership="enemyOwnership"
        :difficulty="difficulty"
        :capture="captureState"
        :effects="enemyEffects"
        :tags="enemyTags"
        :reaction="enemyReaction"
        :reaction-key="enemyReactionKey"
      >
        <!-- Extension de capture : seulement face à un sauvage, jamais face à un dresseur. -->
        <template v-if="showCapture" #extension>
          <BattleCapture
            ref="captureRef"
            :enemy="props.enemy"
            :enemy-hp="enemyHp"
            :player-hp="playerHp"
            :stop-battle="stopBattleForCapture"
            :overlay-target="sceneEl"
            :enemy-area="enemyArea"
            :shortcut-target="shortcutEl"
            @update:capturing="capturing = $event"
            @update:state="captureState = $event"
            @finished="onCaptureEnd"
          />
        </template>
      </BattleInfoCard>
      <div class="player-stack">
        <div ref="shortcutEl" class="shortcut-slot" />
        <BattleInfoCard
          class="card-player"
          side="player"
          animated
          :exit="playerCardExit"
          :mon="displayedPlayer"
          :hp="playerHp"
          :max-hp="playerMaxHp"
          color="#3b82f6"
          :bar-kind="playerBar.kind"
          :bar-value="playerBar.value"
          :bar-label="playerBar.label"
          :effects="props.showEffects ? dex.effects : []"
          :tags="playerTags"
          :reaction="playerReaction"
          :reaction-key="playerReactionKey"
        >
          <template v-if="hasItems && dockMode" #extension>
            <BattleItemDock
              :mode="dockMode"
              :enemy="displayedEnemy"
              :busy="!battleActive || enemyHp <= 0 || playerHp <= 0"
              :capturing="captureBusy"
              :net-busy="netBusy"
              :overlay-target="sceneEl"
              :enemy-area="enemyArea"
              :player-area="playerArea"
              :blast="grenadeBlast"
              @hit="onThrowHit"
            />
          </template>
        </BattleInfoCard>
      </div>

      <BattleFoeItem
        v-if="props.trainer"
        :kind="props.foeItem"
        :name="props.trainer.name"
        :enemy-id="displayedEnemy.id"
        :ratio="enemyMaxHp ? enemyHp / enemyMaxHp : 0"
        :active="battleActive && playerHp > 0 && enemyHp > 0"
        :blast="foeGrenade"
        @used="emit('foeItemUsed')"
      />

      <div class="absolute bottom-1.5 left-1.5 z-20 flex flex-col items-start gap-1">
        <slot />
      </div>
    </div>
  </div>
</template>

<style scoped>
.scene {
  min-height: 260px;
}
/* La scène proprement dite : c'est elle qui sert de conteneur aux requêtes `@container scene`. */
.stage {
  container: scene / size;
}
.zone-enemy {
  position: absolute;
  /* Spam de tapes : ni zoom au double-tap, ni sélection, ni halo gris du navigateur. */
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  top: 5%;
  right: 3%;
  width: 56%;
  height: 44%;
  cursor: crosshair;
}
.zone-player {
  position: absolute;
  bottom: 3%;
  left: 3%;
  width: 52%;
  height: 40%;
}
.card-enemy {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 10;
}
.player-stack {
  position: absolute;
  right: 8px;
  bottom: 14px;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}
/* Vide (donc sans hauteur) quand il n'y a pas de raccourci. */
.shortcut-slot {
  display: flex;
  /* Décalé du coin, vers l'arc naturel du pouce droit quand on tient le téléphone. */
  margin: 0 12px 10px 0;
}
/* Sans fondu : la copie animée (sprite + ombre) prend la place au même instant. */
.enemy-wrap {
  transition: none;
}
.enemy-wrap.is-capturing {
  opacity: 0;
}
/* Le dresseur occupe le coin haut-droit : l'ennemi se décale vers la gauche. */
.has-trainer .zone-enemy {
  right: 20%;
  top: 13%;
  width: 50%;
}
@container scene (min-width: 700px) {
  .has-trainer .zone-enemy {
    right: 21%;
    top: 12%;
    width: 34%;
    height: 54%;
  }
  .has-trainer .card-enemy {
    right: calc(55% + 12px);
  }
  .zone-enemy {
    top: 10%;
    right: 6%;
    width: 36%;
    height: 56%;
  }
  .zone-player {
    bottom: 4%;
    left: 6%;
    width: 36%;
    height: 56%;
  }
  /* Grand écran : chaque carte se colle au sprite de son camp pour qu'on sache à qui elle appartient. */
  .card-enemy {
    top: 52px;
    right: calc(42% + 12px);
    left: auto;
  }
  .player-stack {
    bottom: 16px;
    left: calc(42% + 12px);
    right: auto;
    align-items: flex-start;
  }
  /* Grand écran : la souris est déjà près de la languette, le raccourci serait redondant. */
  .shortcut-slot {
    display: none;
  }
}
/* Scène très basse (split) : le raccourci mangerait le sprite ennemi. */
@container scene (max-height: 300px) {
  .shortcut-slot {
    display: none;
  }
}
@container scene (max-height: 380px) {
  .zone-enemy {
    top: 14%;
    height: 42%;
  }
  .zone-player {
    height: 42%;
  }
}

/* Entrée en jeu : la ball arrive en cloche, s'ouvre dans un éclat et le Shlagémon en sort. */
.deploy-ball-mon {
  opacity: 0;
}
.deploy-out-mon {
  animation: deploy-out 0.4s cubic-bezier(0.2, 0.8, 0.3, 1.3) both;
  transform-origin: 50% 85%;
}
.deploy-ball,
.deploy-flash {
  position: absolute;
  left: 50%;
  bottom: 22%;
  z-index: 3;
  display: grid;
  place-items: center;
  width: 3.5rem;
  height: 3.5rem;
  translate: -50% 0;
  pointer-events: none;
}
.deploy-ball {
  animation: deploy-throw 0.42s linear both;
}
.deploy-flash {
  border-radius: 9999px;
  background: radial-gradient(circle, rgb(255 255 255 / 0.95), rgb(255 255 255 / 0) 70%);
  animation: deploy-flash 0.45s ease-out both;
}
@keyframes deploy-out {
  from {
    opacity: 0;
    transform: scale(0.15);
    filter: brightness(3);
  }
  35% {
    opacity: 1;
  }
  to {
    opacity: 1;
    transform: scale(1);
    filter: brightness(1);
  }
}
/* Lancée depuis le bas à gauche : montée, puis chute jusqu'au point d'ouverture. */
@keyframes deploy-throw {
  0% {
    opacity: 0;
    transform: translate(-7rem, 1rem) rotate(-360deg) scale(0.7);
  }
  15% {
    opacity: 1;
  }
  55% {
    transform: translate(-2.5rem, -6rem) rotate(-130deg) scale(1.1);
  }
  100% {
    opacity: 1;
    transform: translate(0, 0) rotate(0deg) scale(1);
  }
}
@keyframes deploy-flash {
  from {
    opacity: 1;
    transform: scale(0.4);
  }
  to {
    opacity: 0;
    transform: scale(3.2);
  }
}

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

/* Ennemi : l'ancien s'efface, le nouveau déboule du bord droit et se pose avec un petit rebond. */
.foe-leave-active {
  transition:
    opacity 0.3s ease,
    transform 0.3s ease;
}
.foe-leave-to {
  opacity: 0;
  transform: scale(0.9);
}
.foe-enter-active {
  animation: foe-enter 0.3s cubic-bezier(0.25, 0.75, 0.4, 1) both;
  transform-origin: 50% 85%;
}
@keyframes foe-enter {
  0% {
    opacity: 0;
    transform: translate(var(--in-x), var(--in-y)) rotate(var(--in-tilt)) scale(0.85);
  }
  25% {
    opacity: 1;
  }
  70% {
    transform: translate(-4%, 0) rotate(0deg) scale(1.06, 0.95);
  }
  100% {
    transform: none;
  }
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
