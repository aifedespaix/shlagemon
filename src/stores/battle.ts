import type { TypeName } from '~/type'
import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'
import { comboFactor } from '~/data/combos'
import { croakKing } from '~/data/items/wearables/croakKing'
import { cuckRing } from '~/data/items/wearables/cuckRing'
import { fetishSock } from '~/data/items/wearables/fetishSock'
import { preyAmulet } from '~/data/items/wearables/preyAmulet'
import { walkieTalkie } from '~/data/items/wearables/walkieTalkie'
import { GRENADE_HITS } from '~/stores/throwables'
import { clickDamageRange, rollClickDamage } from '~/utils/clickDamage'
import { computeDamage, getTypeMultiplier } from '~/utils/combat'
import { isCuckDrunk, nextCuckCrit } from '~/utils/cuckRing'
import { kitStatPercent } from '~/utils/enemyKit'
import { fatigueOf } from '~/utils/fatigue'
import { implantCritChance } from '~/utils/implants'
import { itemPerk } from '~/utils/itemPerks'
import { sockBonus, walkieAssist } from '~/utils/oddItems'
import { WEATHER_DAMAGE_MULTIPLIER } from '~/utils/weather'

export interface AttackResult {
  damage: number
  effect: 'super' | 'not' | 'normal'
  crit: 'critical' | 'weak' | 'normal'
  /** Le talkie-walkie a fait venir du renfort sur ce coup. */
  assist?: boolean
}

interface AttackModifiers {
  damageMultiplier?: number
  /**
   * Garde-fou des ennemis très hauts : un coup porté à ton Shlagémon ne retire
   * jamais plus de `1 / minHitsToDie` de ses PV max (jamais de one-shot).
   */
  minHitsToDie?: number
}

export const useBattleStore = defineStore('battle', () => {
  const dex = useShlagedexStore()
  const weather = useWeatherStore()
  const audio = useAudioStore()
  const disease = useDiseaseStore()
  const manualAttack = useManualAttackStatsStore()
  const cuckCounters = new WeakMap<object, number>()

  /**
   * Tracks the next elemental type index to use for each attacking Shlagémon.
   *
   * WeakMap is used so entries are automatically garbage collected when the
   * attacker is no longer referenced elsewhere.
   */
  let typeCycleIndex: WeakMap<DexShlagemon, number> = new WeakMap()

  let loop: ReturnType<typeof useIntervalFn> | undefined

  /**
   * Vrai de l'envol de la ball jusqu'au verdict (secousses, évasion ou prise) :
   * aucun nouveau combat ni nouvel ennemi ne doit démarrer dans cet intervalle.
   */
  const captureBusy = ref(false)

  /** Ennemi que le Croa de l'espace veut capturer : les coups du joueur le laissent à 1 PV au lieu de le mettre K.O. */
  const sparedId = ref<string | null>(null)

  /** Se résout quand aucune capture n'est en cours (tout de suite si c'est déjà le cas). */
  function waitCaptureIdle(): Promise<void> {
    if (!captureBusy.value)
      return Promise.resolve()
    return new Promise((resolve) => {
      const stop = watch(captureBusy, (busy) => {
        if (!busy) {
          stop()
          resolve()
        }
      })
    })
  }

  function startLoop(handler: () => void, delay = 1000) {
    stopLoop()
    loop = useIntervalFn(handler, delay)
  }

  function stopLoop() {
    loop?.pause()
    loop = undefined
  }

  /**
   * Stops any ongoing battle loop and resets internal type cycle tracking.
   */
  function stopBattle() {
    stopLoop()
    typeCycleIndex = new WeakMap()
  }
  /**
   * Calculates the damage inflicted by an attacker onto a defender.
   *
   * When the attacker has multiple types, each call cycles to the next type,
   * looping back to the first after the last one. This ensures attacks rotate
   * through all available types.
   */
  function attack(
    attacker: DexShlagemon,
    defender: DexShlagemon,
    isPlayerAttacker = false,
    isPlayerDefender = false,
    reduced = false,
    modifiers: AttackModifiers = {},
  ): AttackResult {
    const attackerTypes = attacker.base.types.map(t => t.id) as TypeName[]
    const currentIndex = typeCycleIndex.get(attacker) ?? 0
    const atkType = attackerTypes[currentIndex]
    typeCycleIndex.set(
      attacker,
      attackerTypes.length > 1
        ? (currentIndex + 1) % attackerTypes.length
        : 0,
    )
    const defTypes = defender.base.types.map(t => t.id)
    const atkBonus = isPlayerAttacker
      ? 1 + dex.bonusPercent / 100
      : 1
    const musicBonus = audio.isMusicEnabled ? 1.1 : 1
    const shinyBonus = attacker.isShiny ? 1.15 : 1
    const defBonus = isPlayerDefender
      ? 1 + dex.bonusPercent / 100
      : 1
    const attackStat = isPlayerAttacker
      ? dex.effectiveAttack(attacker)
      : Math.round(attacker.attack * (1 + kitStatPercent(attacker, 'attack') / 100))
    const defenseStat = isPlayerDefender
      ? dex.effectiveDefense(defender)
      : Math.round(defender.defense * (1 + kitStatPercent(defender, 'defense') / 100))
    // Météo et nuit : +20 % sur les types favorisés, des deux côtés. L'arène et le labo restent à l'abri.
    const weatherBonus = weather.boosts(atkType) && !useArenaStore().inBattle && !useLaboratoryStore().isLegendaryBattleActive
      ? WEATHER_DAMAGE_MULTIPLIER
      : 1
    const baseAttack = Math.round(attackStat * atkBonus * musicBonus * shinyBonus * weatherBonus)
    // Easter egg : anneau du cocu + joueur bourré = un critique sur deux.
    const cuckDrunk = isPlayerAttacker && attacker.heldItemId === cuckRing.id && isCuckDrunk(useBarStore().drunkLevel)
    const forcedCrit = cuckDrunk && nextCuckCrit(cuckCounters, attacker)
    const critChance = forcedCrit
      ? 1
      : isPlayerAttacker
        ? implantCritChance(attacker.implants?.crit) + itemPerk(attacker.heldItemId, 'crit') / 100
        : undefined
    const result = computeDamage(baseAttack, atkType, defTypes, critChance)
    // Application des bonus/malus d'attaque et de défense (potions et bonus global)
    const defenseFactor = 100 / (100 + defenseStat)
    const rawDamage = result.damage * defenseFactor / defBonus
    const roundedDamage = Math.max(1, Math.round(rawDamage))
    let finalDamage = reduced
      ? Math.round(roundedDamage / 5)
      : roundedDamage // reduced (case by clicking)
    if (disease.active && attacker.id === dex.activeShlagemon?.id)
      finalDamage = 10

    // Mélanges secrets (data/combos) : ils agissent sur les coups du joueur et se découvrent là.
    const comboDamage = isPlayerAttacker
      ? comboFactor(useCombosStore().use(attacker), 'damage')
      : 1
    const damageMultiplier = (modifiers.damageMultiplier ?? 1) * comboDamage
    if (damageMultiplier !== 1)
      finalDamage = Math.max(0, Math.round(finalDamage * damageMultiplier))
    if (isPlayerDefender && modifiers.minHitsToDie)
      finalDamage = Math.min(finalDamage, Math.ceil(dex.maxHp(defender) / modifiers.minHitsToDie))

    let assist = false
    if (isPlayerAttacker && attacker.heldItemId === fetishSock.id)
      finalDamage = Math.round(finalDamage * sockBonus(fatigueOf(attacker, Date.now())))
    if (isPlayerAttacker && attacker.heldItemId === walkieTalkie.id) {
      const extra = walkieAssist(finalDamage, Math.random())
      assist = extra > 0
      finalDamage += extra
    }

    if (attacker.heldItemId === preyAmulet.id) {
      if (defender.hpCurrent <= 1)
        finalDamage = 0
      else
        finalDamage = Math.min(finalDamage, defender.hpCurrent - 1)
    }

    if (attacker.heldItemId === croakKing.id && defender.isShiny) {
      if (defender.hpCurrent <= 1)
        finalDamage = 0
      else
        finalDamage = Math.min(finalDamage, defender.hpCurrent - 1)
    }

    if (attacker.heldItemId === cuckRing.id && !cuckDrunk) {
      if (Math.random() < 0.5) {
        finalDamage *= 2
      }
      else {
        defender.hpCurrent = Math.min(dex.maxHp(defender), defender.hpCurrent + finalDamage)
        finalDamage = 0
      }
    }

    // Esquive (objets de fête) : le coup passe à côté.
    if (isPlayerDefender && Math.random() * 100 < itemPerk(defender.heldItemId, 'dodge'))
      finalDamage = 0

    // Couvercle et Kebab lancés par le joueur ou par le dresseur (stores/throwables).
    if (isPlayerDefender)
      finalDamage = useThrowStore().absorb(finalDamage, defender.hpCurrent)
    if (isPlayerAttacker)
      finalDamage = useThrowStore().foeAbsorb(defender.id, finalDamage, defender.hpCurrent)

    if (defender.id === sparedId.value)
      finalDamage = Math.max(0, Math.min(finalDamage, defender.hpCurrent - 1))

    defender.hpCurrent = Math.max(0, defender.hpCurrent - finalDamage)
    return { ...result, damage: finalDamage, assist }
  }

  /**
   * Dégâts d'une grenade : `GRENADE_HITS` attaques de son lanceur, en type Feu,
   * sans critique ni hasard (le chiffre est annoncé avant de lancer).
   */
  function grenadeDamage(attacker: DexShlagemon, defender: DexShlagemon, byPlayer: boolean, multiplier = 1): number {
    const attack = byPlayer
      ? dex.effectiveAttack(attacker) * (1 + dex.bonusPercent / 100)
      : attacker.attack * (1 + kitStatPercent(attacker, 'attack') / 100)
    const defense = byPlayer
      ? defender.defense * (1 + kitStatPercent(defender, 'defense') / 100)
      : dex.effectiveDefense(defender)
    const guard = byPlayer
      ? 1
      : 1 + dex.bonusPercent / 100
    const type = defender.base.types.reduce((acc, t) => acc * getTypeMultiplier('feu', t.id).multiplier, 1)
    const hit = attack * type * 100 / (100 + defense) / guard
    return Math.max(1, Math.round(hit * multiplier * GRENADE_HITS))
  }

  /**
   * Executes a manual player click attack.
   *
   * Damage is drawn uniformly between the base 10 and the average level of the
   * Shlagédex (see `utils/clickDamage`), ignoring resistances, weaknesses, potions
   * and held item effects. It is capped by the defender's remaining hit points.
   *
   * @param attacker - The player's attacking shlagemon.
   * @param defender - The defending shlagemon.
   * @returns The resulting damage information.
   */
  function clickAttack(attacker: DexShlagemon, defender: DexShlagemon, modifiers: AttackModifiers = {}, random: number = Math.random()): AttackResult {
    manualAttack.registerClick()

    const range = clickDamageRange(dex.averageLevel, dex.maxHp(defender))
    const baseDamage = Math.min(rollClickDamage(range, random), defender.hpCurrent)
    const damageMultiplier = modifiers.damageMultiplier ?? 1
    const scaledDamage = damageMultiplier !== 1
      ? Math.max(0, Math.round(baseDamage * damageMultiplier))
      : baseDamage
    const floor = defender.id === sparedId.value
      ? 1
      : 0
    const guarded = useThrowStore().foeAbsorb(defender.id, scaledDamage, defender.hpCurrent, false)
    const damage = Math.max(0, Math.min(guarded, defender.hpCurrent - floor))
    defender.hpCurrent -= damage

    return {
      damage,
      effect: 'normal',
      crit: 'normal',
    }
  }

  return {
    attack,
    clickAttack,
    grenadeDamage,
    startLoop,
    stopLoop,
    stopBattle,
    captureBusy,
    sparedId,
    waitCaptureIdle,
  }
})
