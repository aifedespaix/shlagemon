import type { DexShlagemon } from '~/type/shlagemon'
import type { Trainer } from '~/type/trainer'
import { ANOMALY_MAX_LEVEL, ANOMALY_MAX_RARITY } from '~/constants/progression'
import { allShlagemons } from '~/data/shlagemons'
import { applyEnemyKit, rollEnemyKit } from '~/utils/enemyKit'
import { shlagpurForKill } from './anomalyReward'
import { createDexShlagemon } from './dexFactory'

/** Durée d'un Répulsif Fâchiste (ms) : 10 minutes, cumulable. */
export const REPEL_DURATION_MS = 10 * 60 * 1000
/** Combats d'anomalie gagnés au minimum entre deux attaques. */
export const AMBUSH_MIN_GAP = 12
/** Chance d'attaque à chaque combat gagné, une fois l'écart minimum passé (≈ 34 combats en moyenne). */
export const AMBUSH_CHANCE = 1 / 22
/** Combats de répit en plus après avoir refusé ou perdu : pas d'acharnement. */
export const AMBUSH_RELIEF_GAP = 15
/** Un dresseur attaquant aligne au plus ce nombre de Shlagémons. */
export const AMBUSH_TEAM_SIZE = 3
/** Schlags purs de victoire : multiple de ce que rapporterait leur équipe en combat sauvage. */
export const AMBUSH_REWARD_FACTOR = 3
/** Palier de la loot box offerte à la première victoire sur chaque dresseur. */
export const AMBUSH_FIRST_BOX_TIER = 'rare' as const

/** Identifiant d'une attaque : `ambush-<id du roi>`. Ne commence jamais par `king-`. */
export const AMBUSH_ID_PREFIX = 'ambush-'

/**
 * Faut-il attaquer maintenant ? Pure : `roll` est un tirage dans [0, 1[.
 *
 * @param fights - Combats gagnés depuis la dernière attaque.
 * @param relief - Combats de répit supplémentaires (refus, défaite).
 */
export function shouldAmbush(fights: number, relief: number, roll: number): boolean {
  if (fights < AMBUSH_MIN_GAP + relief)
    return false
  return roll < AMBUSH_CHANCE
}

/**
 * Dresseur d'attaque tiré d'un roi ou d'une reine : même personnage, même équipe
 * de base, mais des répliques à lui, et aucune récompense de roi.
 */
export function ambushTrainerFrom(king: Trainer): Trainer {
  const characterId = king.character.id
  return {
    id: `${AMBUSH_ID_PREFIX}${king.id.replace(/^king-/, '')}`,
    character: king.character,
    dialogBefore: `data.ambush.${characterId}.before`,
    dialogAfter: `data.ambush.${characterId}.after`,
    dialogDefeat: `data.ambush.${characterId}.defeat`,
    reward: 0,
    shlagemons: king.shlagemons.slice(-AMBUSH_TEAM_SIZE),
    ambush: true,
  }
}

export function isAmbush(trainer: Pick<Trainer, 'id'> | null | undefined): boolean {
  return !!trainer && trainer.id.startsWith(AMBUSH_ID_PREFIX)
}

/**
 * Niveau du Shlagémon `fromLast` rangs avant le dernier : suit le meilleur
 * niveau du joueur (jamais sous 100, jamais au-delà du plafond d'anomalie).
 */
export function ambushLevel(playerLevel: number, fromLast: number): number {
  const wanted = playerLevel - 2 - fromLast * 3
  return Math.max(100, Math.min(ANOMALY_MAX_LEVEL, wanted))
}

/** Rareté d'un Shlagémon d'attaque : haute, entre 100 et le plafond, un peu plus à la fin. */
export function ambushRarity(level: number, fromLast: number, roll: number): number {
  const floor = Math.max(100, Math.min(ANOMALY_MAX_RARITY, level - 25 - fromLast * 10))
  return Math.round(floor + roll * (ANOMALY_MAX_RARITY - floor))
}

/**
 * Équipe adverse d'une attaque, tirée en une fois : niveaux calés sur le
 * meilleur niveau du joueur, raretés hautes, kit de roi.
 */
export function createAmbushRoster(trainer: Trainer, playerLevel: number, rng: () => number = Math.random): DexShlagemon[] {
  const total = trainer.shlagemons.length
  return trainer.shlagemons.flatMap((spec, index) => {
    const baseId = typeof spec === 'string'
      ? spec
      : spec.baseId
    const base = allShlagemons.find(b => b.id === baseId)
    if (!base)
      return []
    const fromLast = total - 1 - index
    const level = ambushLevel(playerLevel, fromLast)
    const rarity = ambushRarity(level, fromLast, rng())
    const mon = createDexShlagemon(base, false, level, rarity, rarity)
    applyEnemyKit(mon, rollEnemyKit(level, true))
    return [mon]
  })
}

/**
 * Schlags purs d'une attaque gagnée : trois fois ce que vaudraient leurs
 * Shlagémons en combat sauvage, avec le bonus de Résistance et la Fach'Hour.
 */
export function ambushShlagpur(roster: readonly DexShlagemon[], bonusPct: number, fachHour: (mon: DexShlagemon) => boolean): number {
  return roster.reduce(
    (sum, mon) => sum + shlagpurForKill(mon.lvl, mon.rarity, bonusPct, fachHour(mon)) * AMBUSH_REWARD_FACTOR,
    0,
  )
}
