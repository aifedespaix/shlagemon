import type { ActiveEffect } from '~/type/effect'
import type { DexShlagemon } from '~/type/shlagemon'

/**
 * Potions des dresseurs adverses (niveau 50 et plus) : certains de leurs
 * Shlagémons ont une potion passive (attaque, défense ou vitalité) et un petit
 * stock de potions de soin, utilisées quand ils sont bien entamés.
 */
export const ENEMY_KIT_MIN_LEVEL = 50
/** PV (en fraction du max) sous lesquels l'adversaire peut se soigner. */
export const ENEMY_HEAL_BELOW = 0.4
/** Chance, à chacun de ses tours, qu'il se soigne s'il est sous le seuil. */
export const ENEMY_HEAL_CHANCE = 0.4

export type KitBuffType = 'attack' | 'defense' | 'vitality'
const BUFF_TYPES: readonly KitBuffType[] = ['attack', 'defense', 'vitality']

export interface EnemyKit {
  buff?: { type: KitBuffType, percent: number }
  /** Potions de soin restantes. */
  heals: number
  /** Part des PV max rendue par une potion de soin, en %. */
  healPercent: number
}

/** Palier du bonus : 10 %, 25 % ou 50 %, un cran de plus pour un roi. */
export function kitTier(level: number, isKing: boolean): number {
  const tiers = [10, 25, 50]
  const index = level < 65
    ? 0
    : level < 85
      ? 1
      : 2
  return tiers[Math.min(2, index + (isKing ? 1 : 0))]
}

/** Tire le matériel d'un Shlagémon adverse ; `null` sous le niveau 50 ou s'il n'a rien. */
export function rollEnemyKit(level: number, isKing: boolean, rng: () => number = Math.random): EnemyKit | null {
  if (level < ENEMY_KIT_MIN_LEVEL)
    return null
  const buffChance = isKing
    ? 0.7
    : level < 65
      ? 0.35
      : level < 85
        ? 0.5
        : 0.65
  const kit: EnemyKit = {
    heals: 0,
    healPercent: level < 65
      ? 25
      : level < 85
        ? 35
        : 50,
  }
  if (rng() < buffChance) {
    kit.buff = {
      type: BUFF_TYPES[Math.min(BUFF_TYPES.length - 1, Math.floor(rng() * BUFF_TYPES.length))],
      percent: kitTier(level, isKing),
    }
  }
  if (isKing) {
    kit.heals = level >= 80
      ? 2
      : 1
  }
  else if (level >= 60 && rng() < 0.4) {
    kit.heals = 1
  }
  return kit.buff || kit.heals
    ? kit
    : null
}

/** Pose le matériel sur un Shlagémon tout juste créé (la vitalité gonfle ses PV). */
export function applyEnemyKit(mon: DexShlagemon, kit: EnemyKit | null | undefined): void {
  if (!kit)
    return
  mon.kit = {
    ...kit,
    buff: kit.buff
      ? { ...kit.buff }
      : undefined,
  }
  if (kit.buff?.type === 'vitality') {
    mon.hp = Math.round(mon.hp * (1 + kit.buff.percent / 100))
    mon.hpCurrent = mon.hp
  }
}

/** Pourcentage de bonus d'attaque ou de défense d'un adversaire (0 sans potion). */
export function kitStatPercent(mon: Pick<DexShlagemon, 'kit'>, type: 'attack' | 'defense'): number {
  return mon.kit?.buff?.type === type
    ? mon.kit.buff.percent
    : 0
}

/** Doit-il se soigner à ce tour ? `roll` est un tirage dans [0, 1). */
export function shouldEnemyHeal(mon: Pick<DexShlagemon, 'kit' | 'hpCurrent' | 'hp'>, roll: number): boolean {
  const kit = mon.kit
  if (!kit || kit.heals <= 0 || mon.hpCurrent <= 0)
    return false
  return mon.hpCurrent < mon.hp * ENEMY_HEAL_BELOW && roll < ENEMY_HEAL_CHANCE
}

/** Boit une potion de soin : retourne les PV rendus (0 si rien). */
export function drinkEnemyHeal(mon: DexShlagemon): number {
  const kit = mon.kit
  if (!kit || kit.heals <= 0)
    return 0
  kit.heals -= 1
  const before = mon.hpCurrent
  mon.hpCurrent = Math.min(mon.hp, mon.hpCurrent + Math.round(mon.hp * kit.healPercent / 100))
  return mon.hpCurrent - before
}

/** Pastilles à afficher sur la carte de l'adversaire (permanentes, sans minuteur). */
export function enemyKitEffects(mon: Pick<DexShlagemon, 'kit'> | null | undefined): ActiveEffect[] {
  const kit = mon?.kit
  if (!kit)
    return []
  const out: ActiveEffect[] = []
  if (kit.buff) {
    out.push({
      id: -1,
      type: kit.buff.type,
      percent: kit.buff.percent,
      icon: 'i-game-icons:magic-potion',
      expiresAt: Number.MAX_SAFE_INTEGER,
      permanent: true,
    })
  }
  if (kit.heals > 0) {
    out.push({
      id: -2,
      type: 'heal',
      percent: kit.healPercent,
      icon: 'i-game-icons:round-potion',
      expiresAt: Number.MAX_SAFE_INTEGER,
      amount: kit.heals,
      permanent: true,
    })
  }
  return out
}
