import type { DifficultyLevel, GauntletEstimate } from './battleDifficulty'
import type { DexShlagemon } from '~/type/shlagemon'
import { DIFFICULTY_LEVELS } from './battleDifficulty'
import { levelBoost, rarityBoost } from './dexFactory'

/**
 * What holds the player back the most against a team:
 * - `rarity`: the opponents' rarity boosts their stats more than the player's;
 * - `level`: the player is clearly under-levelled;
 * - `type`: raw stats are fine, the matchups (types, items) are not.
 */
export type ScoutCause = 'rarity' | 'level' | 'type'

/**
 * Levels below the toughest opponent that are not blamed on the player: a
 * king's last Shlagémon sits above the zone cap, where XP is halved, so being
 * a couple of levels short is the normal state, not the problem to fix.
 */
export const LEVEL_TOLERANCE = 3

/** Rounded mean rarity of a team (`0` for an empty team). */
export function averageRarity(team: readonly Pick<DexShlagemon, 'rarity'>[]): number {
  if (!team.length)
    return 0
  return Math.round(team.reduce((sum, mon) => sum + mon.rarity, 0) / team.length)
}

/**
 * Raw stat power of a Shlagémon from its rarity and level, the two factors
 * every stat is multiplied by. Items, types and bonuses are left out.
 */
export function statPower(mon: Pick<DexShlagemon, 'rarity' | 'lvl'>): number {
  return rarityBoost(mon.rarity) * levelBoost(mon.lvl)
}

/**
 * Factor to fix first against a team, compared with its toughest member.
 * The first {@link LEVEL_TOLERANCE} levels of deficit are not blamed, so the
 * advice points to what the player can actually change.
 */
export function limitingFactor(
  player: Pick<DexShlagemon, 'rarity' | 'lvl'>,
  team: readonly Pick<DexShlagemon, 'rarity' | 'lvl'>[],
): ScoutCause {
  if (!team.length)
    return 'type'
  const toughest = team.reduce((best, mon) => statPower(mon) > statPower(best)
    ? mon
    : best)
  const rarityRatio = rarityBoost(player.rarity) / rarityBoost(toughest.rarity)
  const levelRatio = Math.min(1, levelBoost(player.lvl + LEVEL_TOLERANCE) / levelBoost(toughest.lvl))
  if (rarityRatio < 1 && rarityRatio <= levelRatio)
    return 'rarity'
  if (levelRatio < 1)
    return 'level'
  return 'type'
}

/** Rank of a difficulty, `0` being the easiest. */
export function difficultyRank(level: DifficultyLevel): number {
  return DIFFICULTY_LEVELS.indexOf(level)
}

/** Whether estimate `a` is a better outlook than `b` for the player. */
export function isBetterOutlook(a: GauntletEstimate, b: GauntletEstimate): boolean {
  const rankA = difficultyRank(a.level)
  const rankB = difficultyRank(b.level)
  if (rankA !== rankB)
    return rankA < rankB
  // Même palier : celui qui tombe plus loin, puis celui qui finit avec plus de PV.
  const fallA = a.fallsAt ?? Infinity
  const fallB = b.fallsAt ?? Infinity
  if (fallA !== fallB)
    return fallA > fallB
  return a.hpLeftRatio > b.hpLeftRatio
}

/**
 * Idle Shlagémon with the best outlook when it beats the active one by at
 * least one difficulty level; `null` otherwise. Busy Shlagémons (breeding,
 * dojo…) cannot fight and are ignored.
 */
export function strongerCandidate(
  mons: readonly DexShlagemon[],
  active: DexShlagemon | null,
  estimate: (mon: DexShlagemon) => GauntletEstimate,
): DexShlagemon | null {
  const reference = active
    ? estimate(active)
    : null
  let best: DexShlagemon | null = null
  let bestEstimate: GauntletEstimate | null = null
  for (const mon of mons) {
    if (mon.busy || mon.id === active?.id)
      continue
    const outlook = estimate(mon)
    if (reference && difficultyRank(outlook.level) >= difficultyRank(reference.level))
      continue
    if (!bestEstimate || isBetterOutlook(outlook, bestEstimate)) {
      best = mon
      bestEstimate = outlook
    }
  }
  return best
}
