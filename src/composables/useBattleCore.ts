import type { MaybeRefOrGetter } from 'vue'
import type { DexShlagemon } from '~/type/shlagemon'
import { GUARD_MIN_LEVEL, MIN_HITS_TO_DIE } from '~/constants/progression'
import { i18n } from '~/modules/i18n'
import { combatTempo } from '~/utils/combat'
import { drinkEnemyHeal, shouldEnemyHeal } from '~/utils/enemyKit'
import { hitSfxFor } from '~/utils/hitSfx'

export interface BattleCoreOptions {
  createEnemy: () => DexShlagemon | null
  /** Délai entre deux coups d'un même combattant ; peut changer en cours de combat (vitesse ×2). */
  tickDelay?: MaybeRefOrGetter<number>
  /** Multiplicateur des dégâts du combat ; peut changer d'un ennemi à l'autre (boss final). */
  damageMultiplier?: MaybeRefOrGetter<number | undefined>
}

export function useBattleCore(options: BattleCoreOptions) {
  const battle = useBattleStore()
  const travel = useZoneTravelStore()
  const evolution = useEvolutionStore()
  /** Un seul démarrage différé à la fois (le dernier demandé gagne). */
  let startToken = 0
  const dex = useShlagedexStore()
  const audio = useAudioStore()
  const manualAttack = useManualAttackStatsStore()
  const baseMultiplier = () => toValue(options.damageMultiplier) ?? 1
  const clickModifiers = () => options.damageMultiplier === undefined
    ? undefined
    : {
        damageMultiplier: baseMultiplier(),
      }
  /** Coups automatiques : multiplicateur du combat × tempo du niveau ennemi. */
  function autoModifiers(foe: DexShlagemon) {
    return {
      damageMultiplier: baseMultiplier() * combatTempo(foe.lvl),
      // Au-dessus du niveau 100 le tempo grandit vite : jamais de one-shot sur ton Shlagémon.
      minHitsToDie: foe.lvl > GUARD_MIN_LEVEL
        ? MIN_HITS_TO_DIE
        : undefined,
    }
  }
  const {
    playerEffect,
    enemyEffect,
    playerVariant,
    enemyVariant,
    showEffect,
  } = useBattleEffects()

  const enemy = ref<DexShlagemon | null>(null)
  const playerHp = ref(0)
  const enemyHp = ref(0)
  const battleActive = ref(false)
  const flashPlayer = ref(false)
  const flashEnemy = ref(false)
  const { start: hideFlashEnemy } = useTimeoutFn(() => (flashEnemy.value = false), 100, { immediate: false })
  const { start: hideFlashPlayer } = useTimeoutFn(() => (flashPlayer.value = false), 100, { immediate: false })
  const playerFainted = ref(false)
  const enemyFainted = ref(false)
  const showAttackCursor = ref(false)
  const cursorX = ref(0)
  const cursorY = ref(0)
  const cursorClicked = ref(false)
  /** Incremented each time the player's Shlagémon auto-attacks (lunge animation). */
  /** Dernière potion de soin bue par l'adversaire (id croissant, PV rendus). */
  const enemyHeal = ref<{ id: number, amount: number } | null>(null)
  let enemyHealId = 0
  const playerAttackKey = ref(0)
  /** Incremented each time the enemy auto-attacks (lunge animation). */
  const enemyAttackKey = ref(0)
  /**
   * Both Shlagémon attack once per `tickDelay`, but half a period apart:
   * the loop runs at `tickDelay / 2` and alternates the attacker, so the
   * fight reads as an exchange of blows instead of simultaneous hits.
   */
  let nextAttacker: 'player' | 'enemy' = 'player'

  function startInterval() {
    battle.startLoop(() => tick(), (toValue(options.tickDelay) ?? 1000) / 2)
  }

  // Changement de vitesse en plein combat : on relance la boucle au nouveau rythme.
  watch(() => toValue(options.tickDelay), () => {
    if (battleActive.value)
      startInterval()
  })

  function stopInterval() {
    battle.stopBattle()
  }

  function stopBattle() {
    // Annule aussi un démarrage différé (évolution à l'écran) : sinon il relancerait
    // un combat plus tard, par exemple en pleine animation de capture.
    startToken++
    battleActive.value = false
    stopInterval()
    manualAttack.endCombat()
  }

  function startBattle(existing?: DexShlagemon | null) {
    // Évolution ou scène à l'écran : le prochain combat attend la fin.
    const token = ++startToken
    // Une capture est en cours : pas de combat avant son verdict (la reprise est gérée par l'appelant).
    if (battle.captureBusy) {
      stopInterval()
      void battle.waitCaptureIdle().then(() => {
        if (token === startToken)
          startBattle(existing)
      })
      return
    }
    if (evolution.blocking) {
      stopInterval()
      void evolution.waitCalm().then(() => {
        if (token === startToken)
          startBattle(existing)
      })
      return
    }
    const active = dex.activeShlagemon
    enemy.value = existing || options.createEnemy()
    if (!enemy.value || !active)
      return
    if (active.hpCurrent <= 0)
      active.hpCurrent = dex.maxHp(active)
    playerHp.value = active.hpCurrent
    enemyHp.value = enemy.value.hpCurrent
    playerFainted.value = false
    enemyFainted.value = false
    nextAttacker = 'player'
    battleActive.value = true
    manualAttack.startCombat()
    startInterval()
  }

  /**
   * Met un adversaire en place sans lancer le combat (temps mort entre deux
   * rencontres). Les PV du joueur restent ceux affichés : l'appelant les fait remonter.
   */
  function prepareBattle(foe: DexShlagemon) {
    stopBattle()
    enemy.value = foe
    enemyHp.value = foe.hpCurrent
    playerFainted.value = false
    enemyFainted.value = false
  }

  function attack() {
    if (travel.active || evolution.blocking || !battleActive.value || !enemy.value || !dex.activeShlagemon)
      return false
    // Manual click attacks intentionally bypass effectiveness toasts.
    battle.clickAttack(dex.activeShlagemon, enemy.value, clickModifiers())
    enemyHp.value = enemy.value.hpCurrent
    flashEnemy.value = true
    hideFlashEnemy()
    return checkEnd()
  }

  /** Ce que ferait une grenade maintenant, lancée par le joueur ou par le dresseur. */
  function grenadeAmount(byPlayer: boolean): number {
    const foe = enemy.value
    const mine = dex.activeShlagemon
    if (!foe || !mine)
      return 0
    return battle.grenadeDamage(
      byPlayer ? mine : foe,
      byPlayer ? foe : mine,
      byPlayer,
      autoModifiers(foe).damageMultiplier,
    )
  }

  /** La grenade du dresseur explose sur ton Shlagémon (Couvercle et Kebab comptent). */
  function foeGrenade(): number {
    const mine = dex.activeShlagemon
    if (!battleActive.value || !mine)
      return 0
    // Jamais plus de la moitié de tes PV d'un coup.
    const raw = Math.min(grenadeAmount(false), Math.ceil(dex.maxHp(mine) / 2))
    const damage = Math.min(mine.hpCurrent, useThrowStore().absorb(raw, mine.hpCurrent))
    mine.hpCurrent -= damage
    playerHp.value = mine.hpCurrent
    flashPlayer.value = true
    hideFlashPlayer()
    checkEnd()
    return damage
  }

  /** Applique à l'affichage un changement de PV ennemi venu d'ailleurs (potion du roi). */
  function syncEnemyHp() {
    if (!enemy.value)
      return false
    enemyHp.value = enemy.value.hpCurrent
    flashEnemy.value = true
    hideFlashEnemy()
    return checkEnd()
  }

  /** One half-period of the loop: the current attacker strikes, then the turn passes. */
  function tick() {
    // The fight waits while the trip between zones is on screen.
    if (travel.active || evolution.blocking || !battleActive.value || !enemy.value || !dex.activeShlagemon)
      return false
    const attacker = nextAttacker
    nextAttacker = attacker === 'player'
      ? 'enemy'
      : 'player'
    if (attacker === 'player') {
      const res = battle.attack(dex.activeShlagemon, enemy.value, true, false, false, autoModifiers(enemy.value))
      showEffect('enemy', res.effect, res.crit, res.assist
        ? i18n.global.t('components.battle.Round.assist')
        : '')
      enemyHp.value = enemy.value.hpCurrent
      flashEnemy.value = true
      hideFlashEnemy()
      playerAttackKey.value++
      audio.playSynthSfx(hitSfxFor('player', res))
    }
    else {
      // L'adversaire entamé boit une potion de soin à la place de son coup.
      if (shouldEnemyHeal(enemy.value, Math.random())) {
        const amount = drinkEnemyHeal(enemy.value)
        enemyHp.value = enemy.value.hpCurrent
        enemyHeal.value = { id: ++enemyHealId, amount }
        audio.playSfx('items-KingPotion-heal')
        return false
      }
      const res = battle.attack(enemy.value, dex.activeShlagemon, false, true, false, autoModifiers(enemy.value))
      showEffect('player', res.effect, res.crit)
      playerHp.value = dex.activeShlagemon.hpCurrent
      flashPlayer.value = true
      hideFlashPlayer()
      enemyAttackKey.value++
      audio.playSynthSfx(hitSfxFor('enemy', res))
    }
    return checkEnd()
  }

  function checkEnd() {
    if (enemyHp.value <= 0 || playerHp.value <= 0) {
      if (playerHp.value <= 0 && !playerFainted.value)
        audio.playSfx('die')
      else if (enemyHp.value <= 0 && !enemyFainted.value)
        audio.playSfx('kill')
      stopBattle()
      playerFainted.value = playerHp.value <= 0
      enemyFainted.value = enemyHp.value <= 0
      return true
    }
    return false
  }

  watch(
    () => dex.activeShlagemon?.hpCurrent,
    (value) => {
      if (typeof value === 'number')
        playerHp.value = value
    },
  )

  onUnmounted(stopInterval)

  return {
    enemy,
    playerHp,
    enemyHp,
    battleActive,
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
    showEffect,
    startBattle,
    prepareBattle,
    stopBattle,
    attack,
    syncEnemyHp,
    grenadeAmount,
    foeGrenade,
    tick,
    checkEnd,
  }
}
