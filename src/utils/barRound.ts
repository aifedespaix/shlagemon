/**
 * Rules of the rounds bought at the bar and of the drunkenness they cause.
 *
 * Each drink adds {@link DRINK_DURATION_MS} to the time left drunk, capped at
 * {@link MAX_DRUNK_MS}. The drunk level follows the time left: one level per
 * drink still "in the blood", so three drinks in a row make the player drunk
 * and the effect fades level by level, drink by drink (up to five drinks).
 */

/** Time one drink keeps the player tipsy, in milliseconds. */
export const DRINK_DURATION_MS = 2 * 60 * 1000
/** Highest drunk level: tipsy, merry, drunk, wasted, plastered. */
export const MAX_DRUNK_LEVEL = 5
/** Longest time the player can stay drunk, in milliseconds. */
export const MAX_DRUNK_MS = DRINK_DURATION_MS * MAX_DRUNK_LEVEL

/** Drunk levels, from sober (0) to plastered (5). */
export type DrunkLevel = 0 | 1 | 2 | 3 | 4 | 5

/**
 * Price of a round: about five wins in the highest wild zone unlocked, so it
 * stays a meaningful spend all along the adventure (wins pay twice as much
 * every five zone levels).
 *
 * @param highestWildLevel - Level cap of the highest wild zone unlocked.
 */
export function roundPrice(highestWildLevel: number): number {
  const level = Math.max(1, highestWildLevel)
  return Math.ceil(5 * 2 ** (level / 5))
}

/**
 * Price of a glass at the night club: a quarter of a win, twenty times cheaper
 * than a round at the bar, so dancing drunk is within anyone's reach.
 *
 * @param highestWildLevel - Level cap of the highest wild zone unlocked.
 */
export function clubDrinkPrice(highestWildLevel: number): number {
  return Math.max(1, Math.ceil(roundPrice(highestWildLevel) / 20))
}

/**
 * Time at which the player sobers up after one more drink.
 *
 * @param drunkUntil - Current sober-up time (epoch ms), 0 when sober.
 * @param now - Current time (epoch ms).
 */
export function addDrink(drunkUntil: number, now: number): number {
  const remaining = Math.max(0, drunkUntil - now)
  return now + Math.min(MAX_DRUNK_MS, remaining + DRINK_DURATION_MS)
}

/**
 * Drunk level for the time left before sobering up.
 *
 * @param drunkUntil - Sober-up time (epoch ms).
 * @param now - Current time (epoch ms).
 */
export function drunkLevel(drunkUntil: number, now: number): DrunkLevel {
  const remaining = drunkUntil - now
  if (remaining <= 0)
    return 0
  return Math.min(MAX_DRUNK_LEVEL, Math.ceil(remaining / DRINK_DURATION_MS)) as DrunkLevel
}

/**
 * Pick the next gossip of a round: an unheard one at random, so the player
 * never hears the same story twice before hearing them all.
 *
 * @param ids - Gossips told at this bar.
 * @param heard - Gossips already heard.
 * @param random - Random source in [0, 1).
 * @returns The gossip id, or `null` when every gossip was already heard.
 */
export function pickGossip(
  ids: readonly string[],
  heard: Readonly<Record<string, boolean>>,
  random: () => number = Math.random,
): string | null {
  const fresh = ids.filter(id => !heard[id])
  if (!fresh.length)
    return null
  return fresh[Math.floor(random() * fresh.length)] ?? fresh[0]
}

/**
 * Drunkenness as a smooth ratio, from 0 (sober) to 1 (plastered). Unlike the
 * level it fades continuously, so visuals can ease out instead of jumping.
 *
 * @param drunkUntil - Sober-up time (epoch ms).
 * @param now - Current time (epoch ms).
 */
export function drunkIntensity(drunkUntil: number, now: number): number {
  return Math.min(1, Math.max(0, (drunkUntil - now) / MAX_DRUNK_MS))
}
