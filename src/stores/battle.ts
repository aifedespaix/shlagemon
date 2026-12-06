import type { TypeName } from '~/type'
import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'
import { croakKing } from '~/data/items/wearables/croakKing'
import { cuckRing } from '~/data/items/wearables/cuckRing'
import { preyAmulet } from '~/data/items/wearables/preyAmulet'
import { computeDamage } from '~/utils/combat'

export interface AttackResult {
  damage: number
  effect: 'super' | 'not' | 'normal'
  crit: 'critical' | 'weak' | 'normal'
}

interface AttackModifiers {
  damageMultiplier?: number
}

export const useBattleStore = defineStore('battle', () => {
  const dex = useShlagedexStore()
  const audio = useAudioStore()
  const disease = useDiseaseStore()
  const manualAttack = useManualAttackStatsStore()

  /**
   * Tracks the next elemental type index to use for each attacking Shlagémon.
   *
   * WeakMap is used so entries are automatically garbage collected when the
   * attacker is no longer referenced elsewhere.
   */
  let typeCycleIndex: WeakMap<DexShlagemon, number> = new WeakMap()

  let loop: ReturnType<typeof useIntervalFn> | undefined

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
      : attacker.attack
    const defenseStat = isPlayerDefender
      ? dex.effectiveDefense(defender)
      : defender.defense
    const baseAttack = Math.round(attackStat * atkBonus * musicBonus * shinyBonus)
    const result = computeDamage(baseAttack, atkType, defTypes)
    // Application des bonus/malus d'attaque et de défense (potions et bonus global)
    const defenseFactor = 100 / (100 + defenseStat)
    const rawDamage = result.damage * defenseFactor / defBonus
    const roundedDamage = Math.max(1, Math.round(rawDamage))
    let finalDamage = reduced
      ? Math.round(roundedDamage / 5)
      : roundedDamage // reduced (case by clicking)
    if (disease.active && attacker.id === dex.activeShlagemon?.id)
      finalDamage = 10

    const damageMultiplier = modifiers.damageMultiplier ?? 1
    if (damageMultiplier !== 1)
      finalDamage = Math.max(0, Math.round(finalDamage * damageMultiplier))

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

    if (attacker.heldItemId === cuckRing.id) {
      if (Math.random() < 0.5) {
        finalDamage *= 2
      }
      else {
        defender.hpCurrent = Math.min(dex.maxHp(defender), defender.hpCurrent + finalDamage)
        finalDamage = 0
      }
    }

    defender.hpCurrent = Math.max(0, defender.hpCurrent - finalDamage)
    return { ...result, damage: finalDamage }
  }

  /**
   * Executes a manual player click attack.
   *
   * The attack always inflicts a fixed amount of 10 damage, ignoring
   * resistances, weaknesses, potions, and held item effects. Damage is capped
   * by the defender's remaining hit points.
   *
   * @param attacker - The player's attacking shlagemon.
   * @param defender - The defending shlagemon.
   * @returns The resulting damage information.
   */
  function clickAttack(attacker: DexShlagemon, defender: DexShlagemon, modifiers: AttackModifiers = {}): AttackResult {
    manualAttack.registerClick()

    const baseDamage = Math.min(10, defender.hpCurrent)
    const damageMultiplier = modifiers.damageMultiplier ?? 1
    const scaledDamage = damageMultiplier !== 1
      ? Math.max(0, Math.round(baseDamage * damageMultiplier))
      : baseDamage
    const damage = Math.min(scaledDamage, defender.hpCurrent)
    defender.hpCurrent -= damage

    return {
      damage,
      effect: 'normal',
      crit: 'normal',
    }
  }

  function duel(player: DexShlagemon, enemy: DexShlagemon, modifiers: AttackModifiers = {}) {
    const playerResult = attack(player, enemy, true, false, false, modifiers)
    let enemyResult: AttackResult | null = null
    if (enemy.hpCurrent > 0)
      enemyResult = attack(enemy, player, false, true, false, modifiers)
    return { player: playerResult, enemy: enemyResult }
  }

  return {
    attack,
    clickAttack,
    duel,
    startLoop,
    stopLoop,
    stopBattle,
  }
})
