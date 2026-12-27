<script setup lang="ts">
import type { LaboratoryLootEntry } from '~/components/laboratory/LootFeed.vue'
import type { AsteroidType, LaboratoryEvent, LaboratoryEventKind, LaboratoryShipHit } from '~/modules/three/laboratoryScene'
import type { DialogNode } from '~/type/dialog'
import type { LootTierId } from '~/type/lootbox'
import type { BaseShlagemon, DexShlagemon } from '~/type/shlagemon'
import type { LabMood } from '~/utils/laboratoryScore'
import { storeToRefs } from 'pinia'
import { useLaboratoryCombo, useLaboratoryWave } from '~/composables/useLaboratoryRun'
import { CONTAMINATED_MERDANT_TRACK, contaminatedMerdant, profMerdant } from '~/data/characters/prof-merdant'
import { masterShlageball } from '~/data/items/shlageball'
import { allShlagemons } from '~/data/shlagemons'
import artichaud from '~/data/shlagemons/artichaud'
import electhordu from '~/data/shlagemons/electhordu'
import mairiousse from '~/data/shlagemons/mairiousse'
import mewteub from '~/data/shlagemons/mewteub'
import sulfusouris from '~/data/shlagemons/sulfusouris'
import zebrapoisbleu from '~/data/shlagemons/zebrapoisbleu'
import { createLaboratoryScene } from '~/modules/three/laboratoryScene'
import { toast } from '~/modules/toast'
import { useLaboratoryExpeditionStore } from '~/stores/laboratoryExpedition'
import { AUTO_AVG_ASTEROID_REWARD, autoInterval, FRENZY_BOOSTED_SECONDS, hasMilestone, SURCHARGE_COUNT, SURCHARGE_POWER } from '~/utils/autoShooter'
import { duelHits } from '~/utils/battleDifficulty'
import { ultraShinySfx } from '~/utils/celebrationSound'
import { bossDamageMultiplier, combatTempo } from '~/utils/combat'
import { createDexShlagemon } from '~/utils/dexFactory'
import { createFinalBossEnemy, finalBossDamageMultiplier, pickBossReplacement } from '~/utils/finalBoss'
import { implantCritChance } from '~/utils/implants'
import { WAVE_EXPEDITION_BOOST_MS } from '~/utils/laboratoryExpedition'
import { asteroidReward, autoAsteroidReward, canBeginWave, FRENZY_COOLDOWN_SECONDS, FRENZY_INTERVAL_MS, FRENZY_SECONDS, frenzyShotReward, PASSIVE_RESEARCH_INTERVAL_MS, relicWindow, researchGain, shouldHideCursor, TOUCH_FRENZY_AIM_RADIUS, TOUCH_FRENZY_INTERVAL_MS, WAVE_FAIL_KEEP_RATIO, waveTarget } from '~/utils/laboratoryRun'
import { WEEKLY_TYPE_BONUS, weeklyType } from '~/utils/laboratoryWeekly'
import { hasShiny } from '~/utils/shiny'
import { makeUltra, SPACE_ULTRA_CHANCE } from '~/utils/ultra'

interface HudHandle {
  updateAim: (position: { x: number, y: number }) => void
}

const laboratory = useLaboratoryStore()
const appeauTrial = useAppeauStore()
/** L'épreuve d'appeau qui se joue ici : son compte reste sous les yeux. */
const asteroidTrial = computed(() => appeauTrial.goal?.counter === 'asteroids' && appeauTrial.available
  ? { value: appeauTrial.goal.value, need: appeauTrial.goal.need }
  : null)
const audio = useAudioStore()
const inventory = useInventoryStore()
const lootBox = useLootBoxStore()
const game = useGameStore()
const dex = useShlagedexStore()
const wildLevel = useWildLevelStore()
const {
  unlocked,
  score,
  legendaryBattleThreshold,
} = storeToRefs(laboratory)
const {
  capturedBaseIds,
  shlagemons: ownedShlagemons,
  activeShlagemon: activeDexShlagemon,
} = storeToRefs(dex)
const developer = useDeveloperStore()
const { debug } = storeToRefs(developer)
const { t } = useI18n()

const hasCompletedDex = computed(() => capturedBaseIds.value.size >= allShlagemons.length)

const defaultMusic = '/audio/musics/laboratory/space.ogg'
const battleMusic = '/audio/musics/laboratory/battle.ogg'

const RESEARCH_POINT_REWARD = 10

const researchThreshold = computed(() => {
  const baseThreshold = legendaryBattleThreshold.value
  if (debug.value)
    return 1
  return baseThreshold
})

const researchProgress = computed(() => {
  const threshold = researchThreshold.value
  if (threshold <= 0)
    return 0
  return Math.min(score.value, threshold)
})

const isResearchReady = computed(() => {
  const threshold = researchThreshold.value
  if (threshold <= 0)
    return false
  return researchProgress.value >= threshold
})

watch(researchThreshold, (threshold) => {
  laboratory.clampScore(threshold)
})

/**
 * Fait avancer la jauge de recherche. Le bonus de Shlagpur n'est versé que pour
 * les points « pleins » (relique ou recherche passive), pas pour les fractions
 * gagnées sur les astéroïdes ordinaires.
 */
function tryAdvanceResearchProgress(points = 1, withReward = true): boolean {
  const threshold = researchThreshold.value
  if (threshold <= 0)
    return false
  const progressed = laboratory.addScore(points, threshold)
  if (progressed && withReward)
    game.addShlagpur(RESEARCH_POINT_REWARD)
  return progressed
}

let sceneHandle: ReturnType<typeof createLaboratoryScene> | null = null

watch(isResearchReady, (ready) => {
  sceneHandle?.setRelicBoost(ready && !laboratory.fightsDisabled)
})

const expeditions = useLaboratoryExpeditionStore()
const weeklyBonusActive = computed(() => !!activeDexShlagemon.value?.base.types.some(ty => ty.id === weeklyType()))

const combo = useLaboratoryCombo()
const mainPanel = useMainPanelStore()
const wave = useLaboratoryWave()
const autoShooter = useAutoShooterStore()
const autoPanelOpen = ref(false)

/**
 * Plein écran du champ d'astéroïdes : le conteneur passe au-dessus de toute
 * l'interface (téléporté dans `body`) et demande l'API Fullscreen quand elle
 * existe (PC, Android). Sur iOS Safari, seul le mode « au-dessus de tout » joue.
 */
const huntRoot = ref<HTMLElement | null>(null)
const immersive = ref(false)
const { isSupported: fullscreenSupported, isFullscreen, enter: enterFullscreen, exit: exitFullscreen } = useFullscreen(huntRoot)
let enteredFullscreen = false

async function enterImmersive() {
  immersive.value = true
  if (fullscreenSupported.value) {
    await nextTick()
    try {
      await enterFullscreen()
      enteredFullscreen = true
    }
    catch {
      // Refus du navigateur : le mode au-dessus de tout suffit.
    }
  }
}

async function leaveImmersive() {
  immersive.value = false
  if (isFullscreen.value) {
    try {
      await exitFullscreen()
    }
    catch {}
  }
  enteredFullscreen = false
}

function toggleImmersive() {
  if (immersive.value)
    void leaveImmersive()
  else
    void enterImmersive()
}

// Échap (ou geste du navigateur) a quitté le vrai plein écran : on ferme aussi le mode immersif.
watch(isFullscreen, (on) => {
  if (!on && enteredFullscreen && immersive.value) {
    immersive.value = false
    enteredFullscreen = false
  }
})
// Retour mobile / Échap sans plein écran natif : le mode immersif se ferme d'abord.
useBackLayer(() => void leaveImmersive(), immersive)
onBeforeUnmount(() => {
  if (isFullscreen.value)
    void exitFullscreen()
})

/** Secondes écoulées depuis la dernière bombe du tireur automatique. */
const autoElapsed = ref(0)
let autoLastTick = Date.now()

const isUnlocked = computed(() => unlocked.value)
const rendererHost = ref<HTMLElement | null>(null)
const hasStarted = ref(false)
// « Racheter des balls » : revenir au hub pour y ouvrir la Boutique.
watch(() => useBallShopStore().labStoreRequested, (on) => {
  if (on)
    hasStarted.value = false
}, { flush: 'sync' })
const hudRef = shallowRef<HudHandle | null>(null)
let sceneCleanup: (() => void) | null = null

const legendaryState = ref<'idle' | 'intro' | 'battle' | 'victory' | 'defeat' | 'capture'>('idle')
const legendaryEnemy = ref<DexShlagemon | null>(null)
const legendaryBase = ref<BaseShlagemon | null>(null)
const legendaryLevel = ref(150)
/** Rencontre chromatique : capturer l'ennemi rend la fiche du dex chromatique. */
const legendaryShiny = ref(false)
/** Rencontre ultra shiny (rare, une fois l'anomalie ouverte). */
const legendaryUltra = ref(false)

const finaleState = ref<'idle' | 'intro' | 'battle' | 'defeat'>('idle')
const boss = useFinalBossStore()
const anomaly = useAnomalyStore()
const finaleEnemy = ref<DexShlagemon | null>(null)
const finaleSessionTriggered = ref(false)
const shouldLaunchFinale = ref(false)
/**
 * Legendary and elite laboratory encounters hit significantly harder to reinforce their boss status.
 * The damage multiplier is derived from the relative power of both Shlagémon (see `bossDamageMultiplier`).
 */
const legendaryDamageMultiplier = ref(1)
/** Boss final : calé sur un duel miroir 200/200, identique pour tous les adversaires. */
const finaleDamageMultiplier = finalBossDamageMultiplier()
const finaleTickDelay = computed(() => boss.fast ? 500 : 1000)

const isLegendaryActive = computed(() => legendaryState.value !== 'idle')
const isBattleActive = computed(() => legendaryState.value === 'battle' && !!legendaryEnemy.value)
const isFinaleActive = computed(() => finaleState.value !== 'idle')

const shouldShowIntro = computed(() => isUnlocked.value && !hasStarted.value)
const isInteractive = computed(() => isUnlocked.value && hasStarted.value && !shouldShowIntro.value && !isLegendaryActive.value && !isFinaleActive.value)

const isInteractiveTicker = computed(() => isUnlocked.value && hasStarted.value && !isLegendaryActive.value && !isFinaleActive.value)

const shouldRunResearchTimer = computed(() => isUnlocked.value && hasStarted.value && !isLegendaryActive.value && !isFinaleActive.value)

const { pause: pauseResearchTimer, resume: resumeResearchTimer } = useIntervalFn(() => {
  if (researchThreshold.value <= 0)
    return
  if (isResearchReady.value)
    return
  tryAdvanceResearchProgress()
}, PASSIVE_RESEARCH_INTERVAL_MS, { immediate: false })

/** Temps de jeu actif depuis que la jauge est pleine (ne s'écoule ni pendant un dialogue ni hors du champ). */
const readyActiveMs = ref(0)
const signal = computed(() => relicWindow(readyActiveMs.value))
const signalSeconds = computed(() => Math.ceil(signal.value.remainingMs / 1000))
watch(isResearchReady, (ready) => {
  if (!ready)
    readyActiveMs.value = 0
})
const signalClosed = computed(() => isResearchReady.value && !laboratory.fightsDisabled && !signal.value.open)
watch(signalClosed, closed => sceneHandle?.setRelicSuppressed(closed), { immediate: true })
watch(() => laboratory.fightsDisabled, (off) => {
  sceneHandle?.setRelicBoost(isResearchReady.value && !off)
  if (off && wave.active.value)
    wave.stop()
})

/** Tactile : rester appuyé verrouille la cible la plus proche, relâcher tire ; un tap est aidé. */
const LOCK_MS = 450
const LOCK_RADIUS = 0.34
const TAP_ASSIST_RADIUS = 0.22
const lock = reactive({
  active: false,
  found: false,
  locked: false,
  x: 0,
  y: 0,
  ratio: 0,
})
let lockStart = 0
/** Souris ou doigt : change la consigne « maintiens » et l'aide à la visée. */
const pointerKind = ref(typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches
  ? 'touch'
  : 'mouse')

/** Tir frénétique : tenir le clic (ou le doigt) tire en rafale et aucun raté ne coûte de points. */
const frenzyLeft = ref(0)
const frenzyCooldown = ref(0)
/** Durée d'un tir frénétique, allongée par un palier du tireur. */
const frenzySeconds = computed(() => hasMilestone(autoShooter.levels, 'frenzy')
  ? FRENZY_BOOSTED_SECONDS
  : FRENZY_SECONDS)
/** Hauteur du tableau de bord : le combo et le butin se posent juste au-dessus. */
const cockpitRef = ref<HTMLElement | null>(null)
const { height: cockpitHeight } = useElementSize(cockpitRef)
/** Bonus armé pour le prochain tir : bombe nucléaire ou mini trou noir (un seul à la fois). */
const bonus = ref<'nuke' | 'hole' | null>(null)
const relicMarker = ref<{ x: number, y: number, distance: number } | null>(null)
/** Annonce d'événement du champ et coque du vaisseau mère en cours. */
const eventLabel = ref('')
const motherHull = ref<number | null>(null)
const fieldEvent = ref<LaboratoryEventKind | null>(null)
let eventLabelTimer: ReturnType<typeof setTimeout> | undefined
const lootTimers = new Set<ReturnType<typeof setTimeout>>()
const lootEntries = ref<LaboratoryLootEntry[]>([])
let lootId = 0
/** Une rafale a déjà été tirée pendant cette frénésie : la musique monte et le reste. */
const frenzyLaunched = ref(false)
const holding = ref(false)
const frenzyActive = computed(() => frenzyLeft.value > 0)
/** Nombre de relances par un doré pendant cette frénésie : chaque relance rejoue l'éclat doré. */
const frenzyRenews = ref(0)
/** En rafale à cet instant : dès qu'on relâche, le HUD redemande de maintenir. */
const frenzyFiring = computed(() => frenzyActive.value && holding.value)
/** Dernier point visé (coordonnées normalisées) : le tireur auto l'évite. */
let lastAimNdc: { x: number, y: number } | null = null

/** Butin en coin d'écran : durée d'affichage d'un gain isolé et nombre maximal de lignes. */
const LOOT_STAY_MS = 2200
const LOOT_MAX_ENTRIES = 6
/** Escadrille entièrement abattue : prime en Schlags purs et chance que la boîte soit rare. */
const SQUADRON_BONUS_SP = 200
const SQUADRON_RARE_CHANCE = 0.3

/** Jusqu'à cet instant (ms), le timer du combo est remis au maximum. */
let comboHoldUntil = 0

const { pause: pauseRunTicker, resume: resumeRunTicker } = useIntervalFn(() => {
  const at = Date.now()
  if (isResearchReady.value && !wave.active.value)
    readyActiveMs.value += 200
  // Arme spéciale en cours : le multiplicateur ne retombe pas pendant que l'écran est chargé.
  if (at < comboHoldUntil)
    combo.refresh(at)
  if (frenzyLeft.value > 0) {
    // Arrondi au dixième : sans lui le décompte afficherait une seconde de trop.
    frenzyLeft.value = Math.max(0, Math.round((frenzyLeft.value - 0.2) * 10) / 10)
    if (frenzyLeft.value === 0) {
      frenzyCooldown.value = FRENZY_COOLDOWN_SECONDS
      audio.playLabSfx('labFrenzyOff')
    }
  }
  else if (frenzyCooldown.value > 0) {
    frenzyCooldown.value = Math.max(0, frenzyCooldown.value - 0.2)
  }
  combo.tick(at)
  const outcome = wave.tick(at)
  if (outcome)
    resolveWave(outcome)
}, 200, { immediate: false })

/** Le tireur automatique tire quand le champ d'astéroïdes est ouvert, pas pendant une vague. */
const autoShooterLabOpen = computed(() => isUnlocked.value && hasStarted.value)
watch(autoShooterLabOpen, open => (autoShooter.labOpen = open), { immediate: true })
onBeforeUnmount(() => {
  autoShooter.labOpen = false
})
const autoShooterActive = computed(() => isInteractive.value && autoShooter.enabled && !wave.active.value)
/** Incrémenté à chaque tir du tireur : relance le flash de la barre du bas. */
const autoShotCount = ref(0)
const autoRatio = computed(() => Math.min(1, autoElapsed.value / autoInterval(autoShooter.levels.cadence)))

/** Verse le gain d'une bombe (auto ou surcharge) et la recherche passive correspondante. */
function payAutoKills(kills: Array<{ type: AsteroidType, rewardMultiplier: number }>, factor: number, quiet = false) {
  if (!quiet) {
    audio.playLabSfx('labBoom', {
      power: Math.min(4, 1 + kills.length * 0.4),
    })
  }
  let gain = 0
  for (const kill of kills)
    gain += autoAsteroidReward(kill.type, AUTO_AVG_ASTEROID_REWARD)
  gain = Math.round(gain * factor * (weeklyBonusActive.value
    ? WEEKLY_TYPE_BONUS
    : 1))
  game.addShlagpur(gain)
  laboratory.recordAsteroids(kills.length)
  autoShooter.lastGain = gain
  // Comme un astéroïde ordinaire : un peu de recherche, jamais plus, et jamais de vague.
  if (!isResearchReady.value)
    tryAdvanceResearchProgress(researchGain('rock', 1) * kills.length, false)
}

/** Un trait de la rafale du drone. */
function burstSound(index: number, pan: number) {
  audio.playLabSfx('labBurst', { power: index, pan: pan * 0.7 })
}

function fireAutoBomb() {
  if (!sceneHandle)
    return
  autoShotCount.value++
  const bomb = autoShooter.rollBomb()
  if (!bomb.hit) {
    sceneHandle.autoBurst(0, lastAimNdc, () => {}, burstSound)
    return
  }
  sceneHandle.autoBurst(bomb.count, lastAimNdc, (kills) => {
    if (kills.length)
      payAutoKills(kills, bomb.multiplier * bomb.critPower)
  }, burstSound)
}

const surchargeNow = ref(Date.now())
useIntervalFn(() => {
  surchargeNow.value = Date.now()
}, 1000)
const surchargeSeconds = computed(() => Math.ceil(autoShooter.surchargeRemainingMs(surchargeNow.value) / 1000))

/** Surcharge : bombe géante à la demande, chaîne courante × 3, jamais sur un Taurus. */
function fireSurcharge() {
  if (!sceneHandle || !isInteractive.value || wave.active.value)
    return
  const multiplier = autoShooter.multiplier
  if (!autoShooter.useSurcharge())
    return
  sceneHandle.autoBurst(SURCHARGE_COUNT, lastAimNdc, (kills) => {
    if (kills.length)
      payAutoKills(kills, multiplier * SURCHARGE_POWER)
  }, burstSound)
}

const { pause: pauseAutoShooter, resume: resumeAutoShooter } = useIntervalFn(() => {
  const now = Date.now()
  // Au plus une seconde par pas : un onglet en veille ne rattrape pas son retard.
  autoElapsed.value += Math.min(1, (now - autoLastTick) / 1000)
  autoLastTick = now
  const interval = autoInterval(autoShooter.levels.cadence)
  if (autoElapsed.value >= interval) {
    autoElapsed.value = 0
    fireAutoBomb()
  }
}, 250, { immediate: false })

watch(autoShooterActive, (active) => {
  sceneHandle?.setAutoWeapon(active)
  if (active) {
    autoLastTick = Date.now()
    resumeAutoShooter()
  }
  else {
    pauseAutoShooter()
  }
}, { immediate: true })

watch(isInteractiveTicker, (active) => {
  if (active) {
    // Fin du dialogue : combo, chaîne et surcharge reprennent là où elles s'étaient arrêtées.
    combo.thaw()
    autoShooter.resumeClock()
    resumeRunTicker()
  }
  else {
    combo.freeze()
    autoShooter.pauseClock()
    pauseRunTicker()
  }
}, { immediate: true })

watch(shouldRunResearchTimer, (active) => {
  if (active)
    resumeResearchTimer()
  else
    pauseResearchTimer()
}, { immediate: true })

const activePlayer = computed(() => activeDexShlagemon.value ?? ownedShlagemons.value[0] ?? null)

const _showFinaleSwitchModal = ref(false)
/** Shlagémons encore en état de se battre : ni K.O. depuis le dernier point de sauvegarde, ni occupés. */
function isBossCandidate(mon: DexShlagemon) {
  return !mon.busy && !boss.isKnockedOut(mon.id) && mon.hpCurrent > 0
}
const _finaleSwitchCandidates = computed(() => {
  if (finaleState.value !== 'battle')
    return []
  const currentId = activePlayer.value?.id
  return dex.shlagemons.filter(mon => mon.id !== currentId && isBossCandidate(mon))
})
const _canSwitchFinale = computed(() => finaleState.value === 'battle' && _finaleSwitchCandidates.value.length > 0)
const _finaleSwitchDisabledIds = computed(() => {
  if (finaleState.value !== 'battle')
    return dex.shlagemons.map(mon => mon.id)
  const currentId = activePlayer.value?.id
  return dex.shlagemons
    .filter(mon => mon.id === currentId || !isBossCandidate(mon))
    .map(mon => mon.id)
})

const _finaleSelectedIds = computed(() =>
  activeDexShlagemon.value
    ? [activeDexShlagemon.value.id]
    : [],
)

// Depuis main
const isLegendaryBase = computed(() => legendaryBase.value?.speciality === 'legendary')

const legendaryBaseName = computed(() => legendaryBase.value
  ? t(legendaryBase.value.name)
  : '')
const legendaryBattleTitle = computed(() => t(
  isLegendaryBase.value
    ? 'components.panel.Laboratory.legendaryBattle.title'
    : 'components.panel.Laboratory.legendaryBattle.eliteTitle',
))

function legendaryDialogKey(
  section: 'intro' | 'victory' | 'defeat' | 'capture',
  field: 'text' | 'hunt' | 'continue' | 'skip',
): string {
  if (isLegendaryBase.value)
    return `components.panel.Laboratory.legendaryDialog.${section}.${field}`
  return `components.panel.Laboratory.legendaryDialog.post.${section}.${field}`
}

function enterHub(finale: boolean) {
  shouldLaunchFinale.value = finale
  hasStarted.value = true
}

function backToHub() {
  void leaveImmersive()
  hasStarted.value = false
}

// Retour mobile / Échap depuis l'espace : retour à l'accueil du labo, pas au village.
// Il ne coupe pas un combat en cours. Le plein écran, activé après, répond en premier.
useBackLayer(() => {
  if (isBattleActive.value || finaleState.value === 'battle')
    toast.info(t('components.layout.QuitConfirm.fightRunning'), { category: 'system', level: 0, pop: true })
  else
    backToHub()
}, () => hasStarted.value)

const legendaryDialogTree = computed<DialogNode[] | null>(() => {
  if (isFinaleActive.value)
    return null
  if (!legendaryBase.value)
    return null
  if (legendaryState.value === 'intro') {
    return [
      {
        id: 'legendary-intro',
        text: t(legendaryDialogKey('intro', 'text'), { name: legendaryBaseName.value }),
        responses: [
          {
            label: t(legendaryDialogKey('intro', 'hunt')),
            type: 'primary',
            action: startLegendaryBattle,
          },
          {
            label: t(legendaryDialogKey('intro', 'skip')),
            type: 'default',
            action: finishLegendaryEncounter,
          },
        ],
      },
    ]
  }
  if (legendaryState.value === 'victory') {
    return [
      {
        id: 'legendary-victory',
        text: t(legendaryDialogKey('victory', 'text'), { name: legendaryBaseName.value }),
        responses: [
          {
            label: t(legendaryDialogKey('victory', 'continue')),
            type: 'primary',
            action: finishLegendaryEncounter,
          },
        ],
      },
    ]
  }
  if (legendaryState.value === 'defeat') {
    return [
      {
        id: 'legendary-defeat',
        text: t(legendaryDialogKey('defeat', 'text'), { name: legendaryBaseName.value }),
        responses: [
          {
            label: t(legendaryDialogKey('defeat', 'continue')),
            type: 'primary',
            action: finishLegendaryEncounter,
          },
        ],
      },
    ]
  }
  if (legendaryState.value === 'capture') {
    return [
      {
        id: 'legendary-capture',
        text: t(legendaryDialogKey('capture', 'text'), { name: legendaryBaseName.value }),
        responses: [
          {
            label: t(legendaryDialogKey('capture', 'continue')),
            type: 'primary',
            action: finishLegendaryEncounter,
          },
        ],
      },
    ]
  }
  return null
})

const finaleDialogTree = computed<DialogNode[] | null>(() => {
  if (finaleState.value === 'intro') {
    return [
      {
        id: 'finale-intro-1',
        text: t('components.panel.LaboratoryBoss.dialog.intro.step1'),
        responses: [
          {
            label: t('components.panel.LaboratoryBoss.dialog.intro.reply1'),
            nextId: 'finale-intro-2',
            type: 'primary',
          },
          {
            label: t('components.panel.LaboratoryBoss.dialog.intro.later'),
            type: 'ghost',
            action: () => {
              finishFinaleEncounter()
              backToHub()
            },
          },
          // Sortie de secours si les survivants ne suffisent plus.
          ...(boss.index > 0 || boss.knockedOut.length
            ? [
                {
                  label: t('components.panel.LaboratoryBoss.dialog.restart.ask'),
                  nextId: 'finale-restart',
                  type: 'danger' as const,
                },
              ]
            : []),
        ],
      },
      {
        id: 'finale-restart',
        text: t('components.panel.LaboratoryBoss.dialog.restart.text'),
        responses: [
          {
            label: t('components.panel.LaboratoryBoss.dialog.restart.no'),
            nextId: 'finale-intro-1',
            type: 'primary',
          },
          {
            label: t('components.panel.LaboratoryBoss.dialog.restart.yes'),
            type: 'danger',
            action: () => {
              boss.restart()
              startFinaleBattle()
            },
          },
        ],
      },
      {
        id: 'finale-intro-2',
        text: t('components.panel.LaboratoryBoss.dialog.intro.step2'),
        responses: [
          {
            label: t('components.panel.LaboratoryBoss.dialog.intro.reply2'),
            nextId: 'finale-intro-3',
            type: 'primary',
          },
        ],
      },
      {
        id: 'finale-intro-3',
        text: t('components.panel.LaboratoryBoss.dialog.intro.step3'),
        responses: [
          {
            label: t('components.panel.LaboratoryBoss.dialog.intro.reply3'),
            nextId: 'finale-intro-4',
            type: 'primary',
          },
        ],
      },
      {
        id: 'finale-intro-4',
        text: t('components.panel.LaboratoryBoss.dialog.intro.step4'),
        responses: [
          {
            label: t('components.panel.LaboratoryBoss.dialog.intro.start'),
            type: 'valid',
            action: startFinaleBattle,
          },
        ],
      },
    ]
  }
  if (finaleState.value === 'defeat') {
    return [
      {
        id: 'finale-defeat-1',
        text: t('components.panel.LaboratoryBoss.dialog.defeat.step1'),
        responses: [
          {
            label: t('components.panel.LaboratoryBoss.dialog.defeat.next'),
            nextId: 'finale-defeat-2',
            type: 'primary',
          },
        ],
      },
      {
        id: 'finale-defeat-2',
        text: t('components.panel.LaboratoryBoss.dialog.defeat.step2'),
        responses: [
          {
            label: t('components.panel.LaboratoryBoss.dialog.defeat.retry'),
            type: 'valid',
            action: finishFinaleEncounter,
          },
        ],
      },
    ]
  }
  return null
})

function openFinaleSwitchModal() {
  if (!_canSwitchFinale.value)
    return
  _showFinaleSwitchModal.value = true
}

/**
 * Apply finale battle switching rules when the player selects a new companion.
 */
function handleFinaleSwitchSelect(mon: DexShlagemon) {
  if (finaleState.value !== 'battle')
    return
  if (activeDexShlagemon.value?.id === mon.id || !isBossCandidate(mon))
    return
  dex.setActiveShlagemon(mon)
}

// PV et K.O. notés au fil du combat : quitter ou recharger ne ressuscite personne.
watch(() => {
  const mon = finaleState.value === 'battle'
    ? activeDexShlagemon.value
    : null
  return mon
    ? `${mon.id}|${mon.hpCurrent}`
    : null
}, () => {
  const mon = activeDexShlagemon.value
  if (finaleState.value !== 'battle' || !mon)
    return
  const kept = boss.rememberHp(mon.id, mon.hpCurrent)
  if (mon.hpCurrent > kept)
    mon.hpCurrent = kept
}, { flush: 'sync' })
// Le dialogue d'intro compte aussi : pas de soins gratuits avant de relancer.
watch(finaleState, state => boss.setFighting(state === 'intro' || state === 'battle'), { flush: 'sync' })
onBeforeUnmount(() => boss.setFighting(false))

/** La bande originale du labo joue pendant la chasse, jamais pendant une vague ou un dialogue. */
const scoreActive = computed(() => isInteractive.value && !wave.active.value && !anomaly.finaleShowing)

function mountScene() {
  if (!rendererHost.value || sceneCleanup || !hasStarted.value)
    return
  const handle = createLaboratoryScene(rendererHost.value)
  handle.setRelicBoost(isResearchReady.value && !laboratory.fightsDisabled)
  handle.setRelicSuppressed(signalClosed.value)
  sceneHandle = handle
  autoShooter.claimBoxes()
  handle.setGoldenLasers(hasMilestone(autoShooter.levels, 'lasers'))
  audio.startLabAmbience()
  handle.onEvent(handleFieldEvent)
  handle.onShipHit(handleShipHit)
  handle.onTurret(pan => audio.playLabSfx('labTurret', { pan: pan * 0.8 }))
  handle.setAutoWeapon(autoShooterActive.value)
  handle.setEventsEnabled(scoreActive.value)
  handle.onRelicMarker((marker) => {
    const next = marker
      ? { x: Math.round(marker.x * 500) / 500, y: Math.round(marker.y * 500) / 500, distance: marker.distance }
      : null
    const current = relicMarker.value
    if (current && next && current.x === next.x && current.y === next.y && current.distance === next.distance)
      return
    relicMarker.value = next
  })
  sceneCleanup = () => {
    audio.stopLabAmbience()
    audio.stopLabScore()
    fieldEvent.value = null
    motherHull.value = null
    handle.cleanup()
    sceneHandle = null
  }
}

function disposeScene() {
  if (!sceneCleanup)
    return
  sceneCleanup()
  sceneCleanup = null
}

const labMood = computed<LabMood>(() => {
  if (frenzyActive.value) {
    return frenzyLaunched.value
      ? 'frenzyHeld'
      : 'frenzy'
  }
  if (fieldEvent.value)
    return fieldEvent.value
  return relicMarker.value
    ? 'taurus'
    : 'calm'
})
/**
 * Coupe la partition de l'espace. Elle avait remplacé la musique du labo : la
 * relancer, sauf si une autre (combat) a déjà pris la suite.
 */
function stopSpaceMusic() {
  audio.stopLabScore()
  if (!audio.currentMusic && mainPanel.current === 'laboratory')
    audio.fadeToMusic(defaultMusic)
}

watch(scoreActive, (active) => {
  sceneHandle?.setEventsEnabled(active)
  if (active)
    audio.startLabScore()
  else
    stopSpaceMusic()
}, { immediate: true })
watch(() => hasMilestone(autoShooter.levels, 'lasers'), golden => sceneHandle?.setGoldenLasers(golden))
watch(labMood, mood => audio.setLabMood(mood))
watch(frenzyActive, active => sceneHandle?.setFrenzy(active))

watch([isUnlocked, hasStarted], ([unlockedState, started]) => {
  if (unlockedState && started)
    nextTick(mountScene)
  else
    disposeScene()
})

watch([
  hasStarted,
  () => anomaly.finalAvailable,
  shouldLaunchFinale,
], ([started, finale, launch]) => {
  if (started && finale && launch && !finaleSessionTriggered.value) {
    finaleSessionTriggered.value = true
    beginFinaleEncounter()
    shouldLaunchFinale.value = false
  }
})

watch(() => rendererHost.value, () => {
  if (!isUnlocked.value || !hasStarted.value)
    return
  disposeScene()
  nextTick(mountScene)
})

watch(shouldShowIntro, (value) => {
  if (value)
    resetAim()
})

watch(hasStarted, (value) => {
  if (value) {
    resetAim()
  }
  else {
    finaleSessionTriggered.value = false
    shouldLaunchFinale.value = false
  }
})

watch(() => legendaryState.value, (state) => {
  if (state !== 'idle')
    resetAim()
})

watch(() => finaleState.value, (state) => {
  if (state !== 'idle')
    resetAim()
})

onUnmounted(() => {
  lootTimers.forEach(clearTimeout)
  lootTimers.clear()
  clearTimeout(eventLabelTimer)
  pauseResearchTimer()
  pauseRunTicker()
  disposeScene()
  // Ne pas relancer la musique du labo ici : la sortie passe par un changement de panneau, et
  // le store ui a déjà lancé la musique de la zone d'arrivée (la relancer la couvrait).
  finaleSessionTriggered.value = false
})

function clampValue(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function updatePointerAim(event: PointerEvent) {
  if (!rendererHost.value)
    return
  const rect = rendererHost.value.getBoundingClientRect()
  const x = clampValue(((event.clientX - rect.left) / rect.width) * 100, 0, 100)
  const y = clampValue(((event.clientY - rect.top) / rect.height) * 100, 0, 100)
  hudRef.value?.updateAim({ x, y })
}

function resetAim() {
  hudRef.value?.updateAim({ x: 50, y: 80 })
}

/** Viseur sur une cible : point rouge. Dernier point visé gardé pour suivre les astéroïdes qui bougent sous un pointeur immobile. */
const aimOnTarget = ref(false)

function probeAim() {
  if (!sceneHandle || !lastAimNdc || !isInteractive.value) {
    aimOnTarget.value = false
    return
  }
  aimOnTarget.value = sceneHandle.probe(lastAimNdc.x, lastAimNdc.y)
}

function rememberAim(event: PointerEvent) {
  if (!rendererHost.value)
    return
  const rect = rendererHost.value.getBoundingClientRect()
  lastAimNdc = {
    x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
    y: -(((event.clientY - rect.top) / rect.height) * 2 - 1),
  }
  sceneHandle?.aim(lastAimNdc.x, lastAimNdc.y)
  probeAim()
}

useIntervalFn(probeAim, 150)

/** Souris dans la zone de tir : le viseur remplace le curseur. */
const cursorHidden = ref(false)
/** Souris sur un bouton : la flèche normale suffit, le viseur s'efface. */
const overControls = ref(false)
// Arrivée dans le champ par un bouton de l'accueil : la souris est encore dessus, le viseur doit se voir.
watch(isInteractive, () => (overControls.value = false))
function updateCursor(event: PointerEvent) {
  const target = event.target as HTMLElement | null
  const overControl = !!target?.closest('button, a, label, input, select, dialog, [role="button"]')
  overControls.value = event.pointerType === 'mouse' && overControl
  cursorHidden.value = shouldHideCursor({
    pointerType: event.pointerType,
    interactive: isInteractive.value,
    overControl,
  })
}

function onPointerMove(event: PointerEvent) {
  updateCursor(event)
  rememberAim(event)
  if (!isInteractive.value)
    return
  updatePointerAim(event)
}

function onPointerLeave(event?: PointerEvent) {
  cursorHidden.value = false
  overControls.value = false
  if (!event || event.pointerType !== 'touch')
    holding.value = false
  if (!event || event.pointerType !== 'touch') {
    lastAimNdc = null
    aimOnTarget.value = false
    sceneHandle?.aim(0, 0)
  }
  if (!event || event.pointerType !== 'touch')
    resetAim()
}

/** Tir frénétique : tenir le clic (ou le doigt) tire en rafale et aucun raté ne coûte de points. */

/** Minuterie du butin, annulée si on quitte le labo. */
function lootLater(delay: number, run: () => void) {
  const timer = setTimeout(() => {
    lootTimers.delete(timer)
    run()
  }, delay)
  lootTimers.add(timer)
}

/** Fait claquer un gain dans le coin de l'écran, puis le renvoie hors champ. */
function popLoot(entry: Omit<LaboratoryLootEntry, 'id'>, stay = LOOT_STAY_MS) {
  const id = ++lootId
  lootEntries.value = [
    ...lootEntries.value.filter(item => !entry.group || item.group !== entry.group),
    { ...entry, id },
  ].slice(-LOOT_MAX_ENTRIES)
  lootLater(stay, () => {
    lootEntries.value = lootEntries.value.filter(item => item.id !== id)
  })
}

/** Butin d'un vaisseau mère : les caisses rentrent une à une, puis chaque gain tombe, du plus petit au plus gros. */
function showMotherLoot(entries: Array<Omit<LaboratoryLootEntry, 'id'>>) {
  const start = 2500
  for (let i = 0; i < 9; i++)
    lootLater(start - 1000 + i * 110, () => audio.playLabSfx('labLootPing', { power: i, pan: 0.5 }))
  popLootAt(start, {
    kind: 'title',
    label: t('components.panel.Laboratory.events.loot'),
  }, 5600)
  entries.forEach((entry, index) => {
    const delay = start + 350 + index * 520
    popLootAt(delay, entry, 5400)
    lootLater(delay, () => audio.playLabSfx('labLootItem', { power: index, pan: 0.5 }))
  })
  lootLater(start + 350 + entries.length * 520, () => audio.playLabSfx('labLootFanfare'))
}

function popLootAt(delay: number, entry: Omit<LaboratoryLootEntry, 'id'>, stay: number) {
  lootLater(delay, () => popLoot(entry, stay))
}

function announce(label: string) {
  eventLabel.value = label
  clearTimeout(eventLabelTimer)
  eventLabelTimer = setTimeout(() => {
    eventLabel.value = ''
  }, 4200)
}

function handleFieldEvent(event: LaboratoryEvent) {
  if (event.phase === 'end') {
    fieldEvent.value = null
    motherHull.value = null
    if (event.kind === 'mother' && !event.destroyed)
      announce(t('components.panel.Laboratory.events.motherEscaped'))
    if (event.kind === 'squadron' && event.squadron && !event.destroyed)
      announce(t('components.panel.Laboratory.events.squadronEscaped', event.squadron))
    return
  }
  fieldEvent.value = event.kind
  announce(t(`components.panel.Laboratory.events.${event.kind}`))
  if (event.kind === 'mother') {
    motherHull.value = 1
    audio.playLabSfx('labAlert', { variant: event.variant })
    if (event.variant)
      announce(t(`components.panel.Laboratory.events.motherHint.${event.variant}`))
  }
  else if (event.kind === 'squadron') {
    audio.playLabSfx('labWhoosh', { pan: -0.8 })
  }
  else {
    audio.playLabSfx('labRiser')
  }
}

/** Escadrille entière abattue : Schlags purs en plus et une boîte. */
function rewardSquadron() {
  const tier: LootTierId = Math.random() < SQUADRON_RARE_CHANCE
    ? 'rare'
    : 'normal'
  game.addShlagpur(SQUADRON_BONUS_SP)
  lootBox.grant(tier, 'laboratory')
  announce(t('components.panel.Laboratory.events.squadronDown'))
  const start = 1700
  popLootAt(start, {
    kind: 'title',
    label: t('components.panel.Laboratory.events.squadronBonus'),
  }, 4600)
  const entries: Array<Omit<LaboratoryLootEntry, 'id'>> = [
    {
      kind: 'sp',
      label: t('components.panel.Laboratory.events.lootSp', { sp: SQUADRON_BONUS_SP }),
    },
    {
      kind: 'box',
      tier,
      label: t('components.panel.Laboratory.events.lootBox', {
        tier: t(`components.lootbox.tier.${tier}`),
      }),
    },
  ]
  entries.forEach((entry, index) => {
    const delay = start + 350 + index * 480
    popLootAt(delay, entry, 4200)
    lootLater(delay, () => audio.playLabSfx('labLootItem', { power: index, pan: 0.5 }))
  })
  lootLater(start + 1300, () => audio.playLabSfx('labLootFanfare'))
}

/** Coup sur un vaisseau : chasseur détruit en un tir, vaisseau mère en plusieurs (Master Balls à la fin). */
function handleShipHit(ship: LaboratoryShipHit) {
  if (ship.kind === 'fighter') {
    audio.playLabSfx('labFighterDie')
    const multiplier = combo.registerKill()
    const base = laboratory.calculateShlagpurReward(2)
    laboratory.recordCombo(combo.combo.value)
    const reward = asteroidReward(base, 'golden', multiplier)
    game.addShlagpur(reward)
    popLoot({
      kind: 'sp',
      group: 'fighter',
      label: ship.squadron
        ? t('components.panel.Laboratory.events.lootFighter', { sp: reward, ...ship.squadron })
        : t('components.panel.Laboratory.events.lootSp', { sp: reward }),
    }, 3200)
    const rank = ship.squadron?.downed ?? 1
    lootLater(1500, () => audio.playLabSfx('labLootPing', { power: rank, pan: 0.5 }))
    if (ship.squadron && ship.squadron.downed === ship.squadron.total)
      rewardSquadron()
    return
  }
  if (ship.deflected) {
    audio.playLabSfx('labDeflect')
    return
  }
  if (!ship.destroyed) {
    motherHull.value = ship.hullRatio
    if (ship.shieldDown) {
      audio.playLabSfx('labShieldDown')
      announce(t('components.panel.Laboratory.events.shieldDown'))
    }
    else if (ship.podBroken) {
      audio.playLabSfx('labPodBreak')
    }
    else {
      audio.playLabSfx('labBossHit')
    }
    return
  }
  motherHull.value = null
  audio.playLabSfx('labBossDie')
  const masters = ship.variant === 'hive'
    ? 2
    : 1
  const sp = ship.variant === 'hive'
    ? 450
    : 300
  const roll = Math.random()
  const tier: LootTierId = ship.variant === 'hive'
    ? (roll < 0.25
        ? 'legendary'
        : 'epic')
    : (roll < 0.12
        ? 'epic'
        : 'rare')
  inventory.add(masterShlageball.id, masters)
  game.addShlagpur(sp)
  lootBox.grant(tier, 'laboratory')
  showMotherLoot([
    {
      kind: 'sp',
      label: t('components.panel.Laboratory.events.lootSp', { sp }),
    },
    {
      kind: 'box',
      tier,
      label: t('components.panel.Laboratory.events.lootBox', {
        tier: t(`components.lootbox.tier.${tier}`),
      }),
    },
    {
      kind: 'master',
      label: t('components.panel.Laboratory.events.lootMaster', { n: masters }),
    },
  ])
  toast.success(t('components.panel.Laboratory.events.motherDown', { masters, sp }), { category: 'shlagemon', level: 0 })
}

function grantBonus() {
  if (bonus.value)
    return
  bonus.value = Math.random() < 0.5
    ? 'nuke'
    : 'hole'
  audio.playLabSfx(bonus.value === 'nuke'
    ? 'labNukeArm'
    : 'labHoleArm')
  toast.info(t(`components.panel.Laboratory.bonus.${bonus.value}Armed`), { category: 'shlagemon', level: 0 })
}

/** Tire le bonus armé à la place d'un tir normal. */
function fireBonus(ndcX: number, ndcY: number) {
  const kind = bonus.value
  if (!kind || !sceneHandle)
    return
  bonus.value = null
  const payBonus = (kills: Array<{ type: AsteroidType, rewardMultiplier: number }>) => {
    comboHoldUntil = Math.max(comboHoldUntil, Date.now() + 2500)
    if (kills.length)
      payAutoKills(kills, 2, true)
  }
  comboHoldUntil = Date.now() + (kind === 'nuke'
    ? 4200
    : 9500)
  if (kind === 'nuke') {
    audio.playLabSfx('labNukeFire', { pan: 0.7 })
    sceneHandle.nuke(ndcX, ndcY, ({ kills, side }) => {
      audio.playLabSfx('labNuke', { pan: side })
      payBonus(kills)
    })
    return
  }
  audio.playLabSfx('labHoleFire', { pan: -0.7 })
  sceneHandle.blackHole(ndcX, ndcY, (kills) => {
    if (!kills.length)
      return
    audio.playLabSfx('labHoleEnd')
    payBonus(kills)
  }, () => audio.playLabSfx('labHoleStart'))
}

function startFrenzy() {
  if (frenzyLeft.value > 0 || frenzyCooldown.value > 0)
    return
  frenzyLeft.value = frenzySeconds.value
  frenzyRenews.value = 0
  frenzyLaunched.value = holding.value
  audio.playLabSfx('labFrenzyOn')
  toast.info(t('components.panel.Laboratory.frenzy.start'), { category: 'shlagemon', level: 0 })
}

/** Un doré touché en plein tir frénétique remet le compteur au maximum : tant qu'on en trouve, ça ne s'arrête pas. */
function renewFrenzy() {
  frenzyLeft.value = frenzySeconds.value
  frenzyRenews.value++
  audio.playLabSfx('labFrenzyRenew')
  navigator.vibrate?.([30, 40, 70])
}

// Les trois dernières secondes se comptent à voix haute.
watch(() => Math.ceil(frenzyLeft.value), (left, before) => {
  if (left < 1 || left > 3 || left >= before || !isInteractive.value)
    return
  audio.playLabSfx('labFrenzyTick', { power: left })
  navigator.vibrate?.(25)
})

function stopHolding(event?: PointerEvent) {
  holding.value = false
  if (event?.pointerType === 'touch')
    releaseLock()
}

function cancelHolding() {
  holding.value = false
  cancelLock()
}
// Changement d'onglet ou de fenêtre : le relâchement n'arrivera jamais.
useEventListener('blur', cancelHolding)

const { pause: pauseFrenzyFire, resume: resumeFrenzyFire } = useIntervalFn(() => {
  if (!holding.value || !frenzyActive.value || !lastAimNdc || !isInteractive.value) {
    return
  }
  frenzyLaunched.value = true
  const near = pointerKind.value === 'touch'
    ? sceneHandle?.nearest(lastAimNdc.x, lastAimNdc.y, TOUCH_FRENZY_AIM_RADIUS)
    : null
  fireManualShot(near ? near.x : lastAimNdc.x, near ? near.y : lastAimNdc.y)
}, computed(() => pointerKind.value === 'touch'
  ? TOUCH_FRENZY_INTERVAL_MS
  : FRENZY_INTERVAL_MS), { immediate: false })
resumeFrenzyFire()
onBeforeUnmount(() => {
  pauseFrenzyFire()
  holding.value = false
})

function refreshLock() {
  if (!lock.active || !sceneHandle || !lastAimNdc)
    return
  const near = sceneHandle.nearest(lastAimNdc.x, lastAimNdc.y, LOCK_RADIUS)
  lock.found = !!near
  lock.x = near ? near.x : lastAimNdc.x
  lock.y = near ? near.y : lastAimNdc.y
  lock.ratio = Math.min(1, (performance.now() - lockStart) / LOCK_MS)
  if (!near) {
    lock.locked = false
  }
  else if (lock.ratio >= 1 && !lock.locked) {
    lock.locked = true
    navigator.vibrate?.(35)
  }
}

const { pause: pauseLock, resume: resumeLock } = useIntervalFn(refreshLock, 50, { immediate: false })
onBeforeUnmount(pauseLock)

function beginLock() {
  lockStart = performance.now()
  lock.active = true
  lock.locked = false
  lock.ratio = 0
  refreshLock()
  resumeLock()
}

function cancelLock() {
  lock.active = false
  lock.locked = false
  pauseLock()
}

/** Relâcher : tire sur la cible verrouillée, ou sur la plus proche pour un simple tap. */
function releaseLock() {
  if (!lock.active)
    return
  refreshLock()
  const wasLocked = lock.locked
  const target = { x: lock.x, y: lock.y }
  cancelLock()
  if (wasLocked) {
    fireManualShot(target.x, target.y)
    return
  }
  if (!lastAimNdc)
    return
  const near = sceneHandle?.nearest(lastAimNdc.x, lastAimNdc.y, TAP_ASSIST_RADIUS)
  fireManualShot(near ? near.x : lastAimNdc.x, near ? near.y : lastAimNdc.y)
}

function onPointerDown(event: PointerEvent) {
  if (!isInteractive.value || !sceneHandle || !rendererHost.value)
    return
  pointerKind.value = event.pointerType

  const rect = rendererHost.value.getBoundingClientRect()
  const ndcX = ((event.clientX - rect.left) / rect.width) * 2 - 1
  const ndcY = -(((event.clientY - rect.top) / rect.height) * 2 - 1)
  updatePointerAim(event)
  rememberAim(event)
  holding.value = true
  if (event.pointerType === 'touch' && !frenzyActive.value) {
    beginLock()
    return
  }
  fireManualShot(ndcX, ndcY)
}

function fireManualShot(ndcX: number, ndcY: number) {
  if (!isInteractive.value || !sceneHandle)
    return
  if (bonus.value) {
    fireBonus(ndcX, ndcY)
    return
  }
  const frenzyShot = frenzyActive.value
  audio.playLabSfx(frenzyShot
    ? 'labShotFrenzy'
    : 'labShot', { pan: ndcX * 0.6 })
  const result = sceneHandle.shoot(ndcX, ndcY)
  if (result?.ship) {
    handleShipHit(result.ship)
    return
  }
  if (!result) {
    if (!frenzyActive.value) {
      combo.registerMiss()
      autoShooter.manualMiss()
    }
    return
  }
  audio.playLabSfx(result.type === 'golden'
    ? 'labGold'
    : result.type === 'relic'
      ? 'labRelic'
      : 'labBoom', {
    power: result.type === 'volatile'
      ? 3
      : 1.5,
    style: result.death,
    surface: result.surface,
    pan: ndcX * 0.6,
  })
  const kills = [
    { type: result.type, rewardMultiplier: result.rewardMultiplier },
    ...result.chain,
  ]
  let relicHit = false
  for (const kill of kills) {
    const multiplier = combo.registerKill()
    const base = laboratory.calculateShlagpurReward(kill.rewardMultiplier)
    laboratory.recordCombo(combo.combo.value)
    const reward = frenzyShotReward(asteroidReward(base, kill.type, multiplier), {
      touch: pointerKind.value === 'touch',
      frenzy: frenzyShot,
    })
    game.addShlagpur(weeklyBonusActive.value
      ? Math.round(reward * WEEKLY_TYPE_BONUS)
      : reward)
    laboratory.registerHit(kill.type === 'relic')
    if (kill.type === 'relic') {
      // Seul le tir direct sur le Taurus compte pour lancer la vague (le premier de la liste).
      if (kill === kills[0])
        relicHit = true
      tryAdvanceResearchProgress(researchGain('relic', multiplier), true)
    }
    else if (!isResearchReady.value) {
      tryAdvanceResearchProgress(researchGain(kill.type, multiplier), false)
    }
  }
  if (kills.some(kill => kill.type === 'golden')) {
    if (frenzyLeft.value > 0)
      renewFrenzy()
    else if (frenzyCooldown.value <= 0)
      startFrenzy()
    else
      grantBonus()
  }
  else if (relicHit && Math.random() < 0.5) {
    grantBonus()
  }
  laboratory.recordAsteroids(kills.length)
  wave.addKills(kills.length)
  const outcome = wave.tick()
  if (outcome) {
    resolveWave(outcome)
    return
  }
  if (relicHit && canBeginWave({
    directType: result.type,
    waveActive: wave.active.value,
    encounterIdle: legendaryState.value === 'idle',
    researchReady: isResearchReady.value,
    fightsDisabled: laboratory.fightsDisabled,
  })) {
    beginWave()
  }
}

/** Jauge pleine et relique touchée : une vague d'astéroïdes précède le légendaire. */
function beginWave() {
  const target = debug.value
    ? 3
    : waveTarget(laboratory.legendaryEncounters)
  wave.start(target)
  toast.info(t('components.panel.Laboratory.wave.start', { target }), { category: 'shlagemon', level: 0 })
}

function resolveWave(outcome: 'success' | 'failed') {
  wave.stop()
  if (outcome === 'success') {
    toast.success(t('components.panel.Laboratory.wave.success'), { category: 'shlagemon', level: 1 })
    laboratory.recordLegendaryEncounter()
    laboratory.recordWaveWon()
    expeditions.accelerate(WAVE_EXPEDITION_BOOST_MS)
    laboratory.resetScore()
    beginLegendaryEncounter()
    return
  }
  const threshold = researchThreshold.value
  laboratory.resetScore()
  laboratory.addScore(threshold * WAVE_FAIL_KEEP_RATIO, threshold)
  toast.warning(t('components.panel.Laboratory.wave.failed'), { category: 'shlagemon', level: 1 })
}

const LEGENDARY_SEQUENCE: Array<{ id: string, level: number }> = [
  { id: artichaud.id, level: 125 },
  { id: electhordu.id, level: 125 },
  { id: sulfusouris.id, level: 125 },
  { id: mewteub.id, level: 150 },
  { id: zebrapoisbleu.id, level: 175 },
  { id: mairiousse.id, level: 200 },
]

const legendaryBaseMap = Object.fromEntries(allShlagemons.map(base => [base.id, base])) as Record<string, BaseShlagemon>

/**
 * Pool of Shlagémon available for repeat research encounters once the Shlagédex is complete.
 * Every specimen, including legendaries, must remain available to match player expectations.
 */
function buildResearchEncounterPool(): readonly BaseShlagemon[] {
  return allShlagemons
}

function beginLegendaryEncounter() {
  if (isFinaleActive.value) {
    if (debug.value)
      console.warn('[Laboratory] Legendary encounter skipped: finale active')
    return
  }
  const encounter = selectLegendaryEncounter()
  if (!encounter) {
    if (debug.value)
      console.warn('[Laboratory] Legendary encounter skipped: no encounter available')
    return
  }
  legendaryBase.value = encounter.base
  legendaryLevel.value = encounter.level
  legendaryShiny.value = encounter.shiny
  legendaryUltra.value = !!encounter.ultra
  if (encounter.ultra) {
    ultraShinySfx()
    toast.info(t('components.panel.Laboratory.ultraSignal'), { category: 'shlagemon', level: 2 })
  }
  else if (encounter.shiny) {
    toast.info(t('components.panel.Laboratory.shinySignal'), { category: 'shlagemon', level: 2 })
  }
  legendaryEnemy.value = null
  legendaryState.value = 'intro'
  if (debug.value)
    console.warn('[Laboratory] Legendary encounter ready', { baseId: encounter.base.id, level: encounter.level })
  audio.fadeToMusic(battleMusic)
  resetAim()
}

function finishLegendaryEncounter() {
  legendaryState.value = 'idle'
  legendaryEnemy.value = null
  legendaryBase.value = null
  legendaryLevel.value = 150
  legendaryShiny.value = false
  legendaryUltra.value = false
  audio.fadeToMusic(defaultMusic)
  resetAim()
  laboratory.setLegendaryBattleActive(false)
}

function selectLegendaryEncounter(): { base: BaseShlagemon, level: number, shiny: boolean, ultra?: boolean } | null {
  if (hasCompletedDex.value)
    return selectEliteEncounter()
  const captured = capturedBaseIds.value
  for (const entry of LEGENDARY_SEQUENCE) {
    if (captured.has(entry.id))
      continue
    const base = legendaryBaseMap[entry.id]
    if (base)
      return { base, level: entry.level, shiny: false }
  }
  return null
}

/**
 * Dex complet : chaque rencontre vise une espèce pas encore chromatique (c'est
 * l'objectif de fin de jeu) ; une fois les 170 chromatiques, retour au hasard.
 */
function selectEliteEncounter(): { base: BaseShlagemon, level: number, shiny: boolean, ultra?: boolean } | null {
  const pool = buildResearchEncounterPool()
  if (!pool.length)
    return null
  // Anomalie ouverte : parfois un ultra shiny, sur une espèce dont il manque la forme ultra.
  if (anomaly.active && Math.random() < SPACE_ULTRA_CHANCE) {
    const notUltra = pool.filter(base => !dex.shlagemons.some(mon => mon.base.id === base.id && mon.ultraUnlocked))
    const choices = notUltra.length ? notUltra : pool
    return {
      base: choices[Math.floor(Math.random() * choices.length)],
      level: 200,
      shiny: true,
      ultra: true,
    }
  }
  const notShiny = pool.filter(base => !dex.shlagemons.some(mon => mon.base.id === base.id && hasShiny(mon)))
  const candidates = notShiny.length ? notShiny : pool
  const base = candidates[Math.floor(Math.random() * candidates.length)]
  return { base, level: 200, shiny: notShiny.length > 0 }
}

/** Choisit le meilleur Shlagémon encore debout contre l'adversaire (types puis puissance). */
function pickBossPlayer(exceptId?: string): DexShlagemon | null {
  const enemy = finaleEnemy.value
  const candidates = dex.shlagemons.filter(mon => mon.id !== exceptId && isBossCandidate(mon))
  if (!candidates.length)
    return null
  const id = pickBossReplacement(
    candidates.map(mon => ({
      id: mon.id,
      types: mon.base.types.map(type => type.id),
      power: dex.effectiveAttack(mon) * dex.maxHp(mon),
    })),
    enemy
      ? enemy.base.types.map(type => type.id)
      : [],
  )
  return candidates.find(mon => mon.id === id) ?? candidates[0]
}

function resetFinaleBattle() {
  finaleEnemy.value = null
}

function beginFinaleEncounter() {
  resetFinaleBattle()
  boss.begin()
  finaleState.value = 'intro'
  resetAim()
}

function startFinaleBattle() {
  const base = boss.currentBase
  if (!base || !dex.shlagemons.length) {
    finishFinaleEncounter()
    return
  }
  finaleEnemy.value = createFinalBossEnemy(base)
  const current = activeDexShlagemon.value
  const player = current && isBossCandidate(current)
    ? current
    : pickBossPlayer()
  if (!player) {
    toast.warn(t('components.panel.LaboratoryBoss.noFighter'))
    finishFinaleEncounter()
    return
  }
  dex.setActiveShlagemon(player)
  finaleState.value = 'battle'
  audio.fadeToMusic(battleMusic)
}

/** Première victoire sur le boss final : une boîte légendaire, une seule fois. */
function rewardFinaleVictory() {
  anomaly.markBossDefeated()
  const id = useLootBoxStore().grant('legendary', 'laboratory', 'laboratory:boss')
  if (id)
    toast.success(t('components.panel.Laboratory.finaleReward'), { category: 'shlagemon', level: 1 })
}

function advanceFinaleEnemy() {
  const cleared = boss.advance()
  if (cleared) {
    // La suite se joue en cinématique (`finale/Watcher.vue`).
    finishFinaleEncounter()
    rewardFinaleVictory()
    return
  }
  const nextBase = boss.currentBase
  if (!nextBase) {
    finishFinaleEncounter()
    return
  }
  finaleEnemy.value = createFinalBossEnemy(nextBase)
  // Le Shlagémon en jeu garde ses PV ; s'il vient d'être soigné ou est mal placé, on garde le meilleur choix.
  const current = activeDexShlagemon.value
  if (!current || !isBossCandidate(current)) {
    const next = pickBossPlayer()
    if (next)
      dex.setActiveShlagemon(next)
  }
}

function onFinaleBattleEnd(result: 'win' | 'lose' | 'draw') {
  if (result === 'win') {
    advanceFinaleEnemy()
    return
  }
  const fallen = activeDexShlagemon.value
  if (fallen) {
    boss.markKnockedOut(fallen.id)
    fallen.hpCurrent = 0
  }
  // Relève automatique : le meilleur Shlagémon encore debout prend la suite sur le même adversaire.
  const relief = pickBossPlayer(fallen?.id)
  if (relief) {
    dex.setActiveShlagemon(relief)
    return
  }
  finaleState.value = 'defeat'
  finaleEnemy.value = null
  boss.defeat()
  audio.fadeToMusic(defaultMusic)
}

function finishFinaleEncounter() {
  finaleState.value = 'idle'
  resetFinaleBattle()
  audio.fadeToMusic(defaultMusic)
  resetAim()
}

function ensureActiveShlagemon() {
  if (!dex.activeShlagemon && dex.shlagemons.length)
    dex.setActiveShlagemon(dex.shlagemons[0])
}

function startLegendaryBattle() {
  if (isFinaleActive.value)
    return
  ensureActiveShlagemon()
  const player = activePlayer.value
  if (!player || !legendaryBase.value) {
    finishLegendaryEncounter()
    return
  }
  player.hpCurrent = dex.maxHp(player)
  const enemy = createDexShlagemon(legendaryBase.value, legendaryShiny.value, legendaryLevel.value, wildLevel.highestWildLevel)
  if (isLegendaryBase.value)
    enemy.rarity = Math.max(enemy.rarity, 100)
  if (legendaryUltra.value)
    makeUltra(enemy)
  enemy.hpCurrent = enemy.hp
  enemy.captureProfile = 'legendary'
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
    musicBonus: 1,
    tempo: combatTempo(enemy.lvl),
  })
  legendaryDamageMultiplier.value = bossDamageMultiplier(playerHit, enemyHit, dex.maxHp(player), enemy.hp)
  legendaryEnemy.value = enemy
  legendaryState.value = 'battle'
  laboratory.setLegendaryBattleActive(true)
}

function onLegendaryBattleEnd(result: 'win' | 'lose' | 'draw') {
  if (result === 'win')
    legendaryState.value = 'victory'
  else
    legendaryState.value = 'defeat'
  legendaryEnemy.value = null
  laboratory.setLegendaryBattleActive(false)
}

function onLegendaryCapture() {
  legendaryState.value = 'capture'
  legendaryEnemy.value = null
  laboratory.setLegendaryBattleActive(false)
}
const ui = useUIStore()
</script>

<template>
  <LayoutTitledPanel
    title=""
    exit-text=""
    :show-footer="false"
  >
    <!-- Desktop: same header as the fight and the village. Mobile: the zone bar at the bottom. -->
    <ZoneHeader v-if="!ui.isMobile" />
    <Teleport to="body" :disabled="!immersive">
      <div
        ref="huntRoot"
        class="flex flex-1 overflow-hidden"
        :style="{ '--cockpit-clear': `${cockpitHeight + 20}px` }"
        :class="[immersive ? 'fixed inset-0 z-[80] h-dvh w-dvw bg-slate-950' : 'relative h-full', cursorHidden ? 'cursor-none' : '']"
        @pointerdown="onPointerDown"
        @pointerup="stopHolding"
        @pointercancel="cancelHolding"
        @pointermove="onPointerMove"
        @pointerleave="onPointerLeave"
      >
        <template v-if="isUnlocked">
          <div
            v-if="finaleDialogTree"
            class="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4 text-slate-100"
          >
            <DialogBox
              :character="contaminatedMerdant"
              :dialog-tree="finaleDialogTree"
              orientation="col"
              :track="CONTAMINATED_MERDANT_TRACK"
              :keep-music-on-exit="true"
            />
          </div>

          <div
            v-if="finaleState === 'battle' && finaleEnemy && activePlayer"
            class="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4"
          >
            <div class="relative h-full max-w-5xl w-full flex flex-col justify-center">
              <BattleRound
                :player="activePlayer"
                :enemy="finaleEnemy"
                :versus-title="t('components.panel.LaboratoryBoss.battle.versus')"
                :versus-foe="contaminatedMerdant"
                items="forbidden"
                :capture-enabled="false"
                :force-show-owned-ball="true"
                :damage-multiplier="finaleDamageMultiplier"
                :tick-delay="finaleTickDelay"
                @end="onFinaleBattleEnd"
              >
                <template #header>
                  <div class="mb-1 flex flex-col items-center justify-center gap-0.5 rounded-lg bg-slate-950/75 px-3 py-1.5 text-center text-slate-100">
                    <span class="text-sm font-bold tracking-wider uppercase md:text-xl md:tracking-[0.3em]">
                      {{ t(boss.isFinal ? 'components.panel.LaboratoryBoss.battle.titleFinal' : 'components.panel.LaboratoryBoss.battle.title') }}
                    </span>
                    <span class="text-xs text-slate-300/80">{{ t('components.panel.LaboratoryBoss.battle.progress', { current: boss.index + 1, total: boss.total, saved: boss.checkpoint }) }}</span>
                  </div>
                  <div class="mb-2 flex flex-wrap items-center justify-center gap-2">
                    <UiButton
                      size="sm"
                      type="default"
                      variant="outline"
                      :disabled="!_canSwitchFinale"
                      @click="openFinaleSwitchModal"
                    >
                      {{ t('components.panel.Laboratory.finaleBattle.switch') }}
                    </UiButton>
                    <UiButton
                      size="sm"
                      type="default"
                      variant="outline"
                      :aria-pressed="boss.fast"
                      @click="boss.fast = !boss.fast"
                    >
                      {{ t(boss.fast ? 'components.panel.LaboratoryBoss.battle.speedOn' : 'components.panel.LaboratoryBoss.battle.speedOff') }}
                    </UiButton>
                    <span class="rounded bg-slate-950/75 px-2 py-0.5 text-xs text-slate-100">
                      {{ t('components.panel.LaboratoryBoss.battle.standing', { n: _finaleSwitchCandidates.length + 1 }) }}
                      · {{ t('components.panel.LaboratoryBoss.battle.heals', { n: boss.healsLeft }) }}
                    </span>
                  </div>
                </template>
              </BattleRound>
              <ShlagemonSelectModal
                v-model="_showFinaleSwitchModal"
                :title="t('components.panel.Laboratory.finaleBattle.selectTitle')"
                :selected-ids="_finaleSelectedIds"
                :disabled-ids="_finaleSwitchDisabledIds"
                :locked="!_canSwitchFinale"
                :close-on-select="true"
                @select="handleFinaleSwitchSelect"
              />
            </div>
          </div>

          <LaboratoryHub
            v-if="shouldShowIntro"
            class="absolute inset-0 z-30 bg-slate-50 dark:bg-slate-950"
            :finale-unlocked="anomaly.finalAvailable"
            @ship="enterHub(false)"
            @finale="enterHub(true)"
          />

          <div
            v-if="legendaryDialogTree"
            class="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80 p-4"
          >
            <DialogBox
              :character="profMerdant"
              :dialog-tree="legendaryDialogTree"
              :play-character-track="false"
              :keep-music-on-exit="true"
            />
          </div>

          <div
            v-if="isBattleActive && legendaryEnemy && activePlayer"
            class="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4"
          >
            <div class="relative h-full max-w-5xl w-full flex flex-col justify-center">
              <BattleRound
                :player="activePlayer"
                :enemy="legendaryEnemy"
                items="boss"
                :force-show-owned-ball="true"
                :damage-multiplier="legendaryDamageMultiplier"
                @end="onLegendaryBattleEnd"
                @capture="onLegendaryCapture"
              >
                <template #header>
                  <div class="flex flex-col items-center justify-center gap-1 pb-2 text-center text-slate-100">
                    <span class="text-xs text-slate-200/80 tracking-[0.2em] uppercase">
                      {{ legendaryBattleTitle }}
                    </span>
                    <span class="text-lg font-semibold">{{ legendaryBaseName }}</span>
                  </div>
                </template>
              </BattleRound>
            </div>
          </div>

          <div
            v-if="legendaryState === 'battle' && (!legendaryEnemy || !activePlayer)"
            class="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/85 p-4"
          >
            <UiInfo color="alert" class="max-w-md text-center">
              {{ t('components.panel.Laboratory.legendaryBattle.missingTeam') }}
            </UiInfo>
          </div>

          <div
            v-if="hasStarted"
            ref="rendererHost"
            class="[-webkit-touch-callout:none] absolute inset-0 touch-none select-none"
            @contextmenu.prevent
          />

          <!-- Barre du haut : navigation, à droite. -->
          <div
            v-if="isInteractive || immersive"
            class="pointer-events-none absolute inset-x-0 top-0 z-[90] flex justify-end p-2"
            :style="{ paddingTop: 'max(0.5rem, env(safe-area-inset-top))', paddingRight: 'max(0.5rem, env(safe-area-inset-right))', paddingLeft: 'max(0.5rem, env(safe-area-inset-left))' }"
          >
            <div class="pointer-events-auto flex flex-wrap justify-end gap-1.5 rounded-xl bg-slate-950/45 p-1 ring-1 ring-white/15" @pointerdown.stop>
              <UiButton
                v-tooltip.bottom="immersive ? t('components.panel.Laboratory.fullscreen.exit') : t('components.panel.Laboratory.fullscreen.enter')"
                size="sm"
                type="icon"
                class="!bg-white/10 !text-slate-100"
                :aria-label="immersive ? t('components.panel.Laboratory.fullscreen.exit') : t('components.panel.Laboratory.fullscreen.enter')"
                @click="toggleImmersive"
              >
                <div :class="immersive ? 'i-carbon-minimize' : 'i-carbon-maximize'" />
              </UiButton>
              <UiButton
                v-if="isInteractive"
                v-tooltip.bottom="t('components.panel.Laboratory.hub')"
                size="sm"
                type="icon"
                class="relative !bg-white/10 !text-slate-100"
                :aria-label="t('components.panel.Laboratory.hub')"
                @click="backToHub"
              >
                <div class="i-carbon:chemistry" />
                <span v-if="expeditions.readyCount > 0" class="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-amber-400 px-1 text-center text-[10px] text-slate-900 leading-4">{{ expeditions.readyCount }}</span>
              </UiButton>
            </div>
          </div>

          <LaboratoryAutoShooter v-model="autoPanelOpen" />

          <div
            v-if="isInteractive"
            ref="cockpitRef"
            class="pointer-events-none absolute inset-x-0 bottom-0 z-[80] px-2"
            :style="{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }"
          >
            <LaboratoryCockpit
              :shot-ratio="autoRatio"
              :shot-count="autoShotCount"
              :surcharge-seconds="surchargeSeconds"
              :paused="wave.active.value"
              @upgrade="autoPanelOpen = true"
              @surcharge="fireSurcharge"
            />
          </div>

          <LaboratoryHud
            v-if="isInteractive"
            ref="hudRef"
            class="absolute inset-0 z-10"
            :progress="researchProgress"
            :threshold="researchThreshold"
            :ready="isResearchReady"
            :fights-off="laboratory.fightsDisabled"
            :on-target="aimOnTarget"
            :aim-hidden="overControls"
            :bonus="bonus"
            :event-label="eventLabel"
            :hull-ratio="motherHull"
            :loot="lootEntries"
            :relic-marker="relicMarker"
            :frenzy-seconds="Math.ceil(frenzyLeft)"
            :frenzy-ratio="frenzyLeft / frenzySeconds"
            :frenzy-held="frenzyFiring"
            :frenzy-renews="frenzyRenews"
            :touch="pointerKind === 'touch'"
            :frenzy-cooldown="Math.ceil(frenzyCooldown)"
            :lock-active="lock.active && !frenzyActive"
            :lock-found="lock.found"
            :lock-locked="lock.locked"
            :lock-ratio="lock.ratio"
            :lock-x="lock.x"
            :lock-y="lock.y"
            :signal-seconds="isResearchReady && !laboratory.fightsDisabled && signal.open ? signalSeconds : 0"
            :signal-return-seconds="isResearchReady && !laboratory.fightsDisabled && !signal.open ? signalSeconds : 0"
            :reward="RESEARCH_POINT_REWARD"
            :combo="combo.combo.value"
            :combo-multiplier="combo.multiplier.value"
            :combo-ratio="combo.remainingRatio.value"
            :wave-active="wave.active.value"
            :wave-kills="wave.kills.value"
            :wave-target="wave.target.value"
            :wave-seconds="wave.remainingSeconds.value"
            :trial="asteroidTrial"
          />
        </template>

        <div
          v-else
          class="relative z-10 h-full w-full flex items-center justify-center p-4"
        >
          <UiInfo color="alert" class="max-w-md">
            {{ t('components.panel.Laboratory.locked') }}
          </UiInfo>
        </div>
      </div>
    </Teleport>
  </LayoutTitledPanel>
</template>
