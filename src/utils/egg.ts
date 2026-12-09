/**
 * Utility helpers related to egg incubation.
 */

/** Minimum incubation duration in milliseconds for rarity 1. */
export const MIN_HATCH_DURATION_MS = 60_000

/** Maximum incubation duration in milliseconds for rarity 100. */
export const MAX_HATCH_DURATION_MS = 3_600_000

/**
 * Compute the incubation duration for a given rarity.
 * The mapping is linear between `MIN_HATCH_DURATION_MS` at rarity 1
 * and `MAX_HATCH_DURATION_MS` at rarity 100.
 *
 * @param rarity - Egg rarity between 1 and 100.
 * @returns Duration in milliseconds until the egg hatches.
 */
export function hatchDurationForRarity(rarity: number): number {
  const clamped = Math.min(100, Math.max(1, Math.round(rarity)))
  const ratio = (clamped - 1) / 99
  return Math.round(
    MIN_HATCH_DURATION_MS
    + ratio * (MAX_HATCH_DURATION_MS - MIN_HATCH_DURATION_MS),
  )
}

/** Nombre d'emplacements de l'incubateur du poulailler. */
export const INCUBATOR_SLOTS = 4

/**
 * Formate un compte à rebours en secondes : `mm:ss`, ou `h:mm:ss` à partir d'une heure.
 */
export function formatCountdown(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const mm = m.toString().padStart(2, '0')
  const ss = sec.toString().padStart(2, '0')
  return h > 0
    ? `${h}:${mm}:${ss}`
    : `${mm}:${ss}`
}

/** Durée en minutes arrondie, pour un libellé court (« 12 min »). */
export function durationMinutes(ms: number): number {
  return Math.max(1, Math.round(ms / 60_000))
}
