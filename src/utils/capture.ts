import type { Ball, DexShlagemon } from '~/type'
import { ANOMALY_MAX_LEVEL, ANOMALY_MAX_RARITY, BASE_MAX_RARITY } from '~/constants/progression'
import { itemPerk } from '~/utils/itemPerks'

/**
 * Paliers des balles, alignés sur les plafonds des badges d'arène : la
 * Shlagéball couvre tout ce que permet le badge du village 20 (niv. 39), la
 * Super tout ce que permettent ceux des villages 40 et 60 (niv. 79), et la
 * Hyper, vendue au village 80, le reste. Chaque niveau autorisé par un badge
 * a ainsi une balle achetable dans un village déjà atteint.
 */
export const BALL_TIER_1_MAX_LEVEL = 39
export const BALL_TIER_2_MAX_LEVEL = 79
/** Au-dessus de ce niveau (anomalie), seule la Master Shlagéball capture. */
export const BALL_TIER_3_MAX_LEVEL = 150

/** Nombre de secousses de la balle : la chance totale est celle de ces tentatives cumulées. */
export const CAPTURE_ATTEMPTS = 3

/**
 * Computes the capture chance for a given enemy and ball without applying randomness.
 *
 * @param enemy - The enemy to try to capture.
 * @param ball - The ball used for the capture attempt.
 * @returns The capture probability expressed as a percentage between 0 and 100.
 */
export function getCaptureChance(enemy: DexShlagemon, ball: Ball): number {
  if (ball.id === 'master-shlag')
    return masterShlagChance(enemy)
  const hpChance = captureChanceFromHp(enemy.hpCurrent / enemy.hp)
  const levelBonus = ballLevelMultiplier(ball, enemy.lvl)
  if (levelBonus <= 0)
    return 0
  const rarityMod = rarityModifier(enemy.rarity)
  const levelPenalty = levelDifficultyMultiplier(enemy.lvl)
  const captureMod = captureBonusMultiplier()
  const chance = Math.min(
    100,
    hpChance * levelBonus * rarityMod * captureMod * levelPenalty,
  )
  // The capture sequence performs up to three attempts. Dividing the
  // probability by three keeps the overall success rate aligned with the
  // computed chance value.
  return chance / 3
}

function masterShlagChance(enemy: DexShlagemon): number {
  const dev = useDeveloperStore()
  if (enemy.lvl > BALL_TIER_3_MAX_LEVEL) {
    const resistance = useResistanceStore()
    const total = masterTotalChance(enemy, resistance.activeBeltBonus + resistance.tenacityFor(enemy.id))
    return perAttemptFromTotal(total)
  }
  const treatAsLegendary = enemy.base.speciality === 'legendary'
    || enemy.captureProfile === 'legendary'
  if (!treatAsLegendary)
    return 100
  const ratio = Math.min(1, Math.max(0, enemy.hpCurrent / enemy.hp))
  const finalChance = 1 + (1 - ratio) * 9
  const perAttempt = 1 - (1 - finalChance / 100) ** (1 / 2)
  if (dev.debug)
    return 100
  return perAttempt * 100
}

/** Chance par secousse (en %) qui donne `total` % sur l'ensemble des secousses. */
function perAttemptFromTotal(total: number): number {
  const t = Math.min(1, Math.max(0, total / 100))
  return (1 - (1 - t) ** (1 / CAPTURE_ATTEMPTS)) * 100
}

/**
 * Chance totale (en %) de la Master Shlagéball sur un Shlagémon d'anomalie
 * (niveau au-dessus de 150) : de 16 % à 10 % selon le niveau et la rareté,
 * jusqu'à +25 % relatifs quand il est presque K.O., plus le bonus de ceinture
 * (points). À 200/200 : 10 % à PV pleins, 12,5 % à 1 PV, 20 % avec une ceinture
 * au maximum. Plafonné à 25 %.
 *
 * @param enemy - Cible.
 * @param beltPoints - Points de capture apportés par la ceinture équipée.
 */
export function masterTotalChance(enemy: DexShlagemon, beltPoints = 0): number {
  const lf = Math.min(1, Math.max(0, (enemy.lvl - BALL_TIER_3_MAX_LEVEL) / (ANOMALY_MAX_LEVEL - BALL_TIER_3_MAX_LEVEL)))
  const rf = Math.min(1, Math.max(0, (enemy.rarity - BASE_MAX_RARITY) / (ANOMALY_MAX_RARITY - BASE_MAX_RARITY)))
  // Un ultra shiny est un mini-boss : deux fois plus dur à capturer.
  const base = (16 - 6 * lf * rf) * (enemy.isUltra ? 0.5 : 1)
  const hp = Math.min(1, Math.max(0, enemy.hpCurrent / enemy.hp))
  return Math.min(25, base * (1 + 0.25 * (1 - hp)) + beltPoints)
}

/**
 * Chance totale de capture (0 à 100) affichée au joueur : celle d'une balle lancée,
 * toutes secousses comprises. Équivaut aux {@link CAPTURE_ATTEMPTS} tentatives
 * indépendantes de `getCaptureChance`, puis du Filet à cons : il multiplie la
 * chance affichée, quelle que soit la balle (Master comprise).
 *
 * @param enemy - Cible.
 * @param ball - Balle lancée.
 * @param withNet - Faux pour connaître la chance sans le filet.
 */
export function getTotalCaptureChance(enemy: DexShlagemon, ball: Ball, withNet = true): number {
  const perAttempt = Math.min(1, Math.max(0, getCaptureChance(enemy, ball) / 100))
  const total = (1 - (1 - perAttempt) ** CAPTURE_ATTEMPTS) * 100
  // Le filet ne tient que sur l'ennemi qui l'a pris.
  return withNet
    ? Math.min(100, total * useThrowStore().captureFactor(enemy.id))
    : total
}

/** Tire une seule fois le résultat d'un lancer : les secousses ne sont plus qu'un effet visuel. */
export function rollCapture(enemy: DexShlagemon, ball: Ball): boolean {
  const dev = useDeveloperStore()
  if (dev.debug && ball.id === 'master-shlag')
    return true
  const success = Math.random() * 100 < getTotalCaptureChance(enemy, ball)
  if (ball.id === 'master-shlag' && enemy.lvl > BALL_TIER_3_MAX_LEVEL) {
    // Ténacité : chaque échec contre le même ennemi aide le lancer suivant.
    const resistance = useResistanceStore()
    if (success)
      resistance.resetTenacity()
    else
      resistance.recordMasterFail(enemy.id)
  }
  return success
}

export function tryCapture(enemy: DexShlagemon, ball: Ball): boolean {
  const chance = getCaptureChance(enemy, ball)
  const dev = useDeveloperStore()
  if (dev.debug) {
    const hpChance = captureChanceFromHp(enemy.hpCurrent / enemy.hp)
    const levelBonus = ballLevelMultiplier(ball, enemy.lvl)
    const rarityMod = rarityModifier(enemy.rarity)
    const levelPenalty = levelDifficultyMultiplier(enemy.lvl)
    const captureMod = captureBonusMultiplier()
    console.warn(
      `Capture chance: ${chance.toFixed(2)}%`,
      {
        level: enemy.lvl,
        hpChance,
        levelBonus,
        rarityMod,
        captureMod,
        levelPenalty,
      },
    )
  }
  return Math.random() * 100 < chance
}

/**
 * Returns the multiplicative capture bonus provided by the Shlagedex store.
 *
 * The store exposes a percentage that should increase capture chances but
 * never penalize them. Any negative value is clamped to zero to avoid
 * unintentionally reducing the probability.
 */
function captureBonusMultiplier(): number {
  const dex = useShlagedexStore()
  const bonus = Math.max(0, dex.captureBonusPercent) + itemPerk(dex.activeShlagemon?.heldItemId, 'capture')
  return 1 + bonus / 100
}

/**
 * Niveau maximal qu'une balle peut capturer, ou `null` si elle n'a pas de limite.
 *
 * @param ball - Balle (ou son identifiant).
 */
export function ballMaxLevel(ball: Pick<Ball, 'id'> | string): number | null {
  const id = typeof ball === 'string'
    ? ball
    : ball.id
  switch (id) {
    case 'shlageball':
      return BALL_TIER_1_MAX_LEVEL
    case 'super-shlageball':
      return BALL_TIER_2_MAX_LEVEL
    case 'hyper-shlageball':
      return BALL_TIER_3_MAX_LEVEL
    default:
      return null
  }
}

/**
 * Indique si une balle est trop faible pour capturer un Shlagémon de ce niveau.
 *
 * @param ball - Balle lancée.
 * @param level - Niveau de l'ennemi.
 */
export function isBallTooWeak(ball: Pick<Ball, 'id'>, level: number): boolean {
  const max = ballMaxLevel(ball)
  return max !== null && level > max
}

function ballLevelMultiplier(ball: Ball, level: number): number {
  if (isBallTooWeak(ball, level))
    return 0
  switch (ball.id) {
    case 'shlageball':
      return 1
    case 'super-shlageball':
      return level <= BALL_TIER_1_MAX_LEVEL
        ? 2
        : 1
    case 'hyper-shlageball':
      if (level <= BALL_TIER_1_MAX_LEVEL)
        return 3
      if (level <= BALL_TIER_2_MAX_LEVEL)
        return 2
      return 1
    default:
      return ball.catchBonus || 1
  }
}

function rarityModifier(rarity: number): number {
  const r = Math.min(ANOMALY_MAX_RARITY, Math.max(1, rarity))
  if (r > BASE_MAX_RARITY) {
    // Rareté d'anomalie : la chance continue de baisser, de ×0,25 (100) à ×0,10 (200).
    return 0.25 - (r - BASE_MAX_RARITY) * 0.15 / (ANOMALY_MAX_RARITY - BASE_MAX_RARITY)
  }
  return 1 - (r - 1) * 0.75 / 99
}

export function captureChanceFromHp(ratio: number): number {
  const r = Math.min(1, Math.max(0, ratio))
  return 89 * (1 - r)
}

export function simpleCapture(enemy: DexShlagemon): boolean {
  const chance = captureChanceFromHp(enemy.hpCurrent / enemy.hp)
  return Math.random() * 100 < chance
}

/**
 * Linear difficulty scaling based on the enemy level.
 *
 * Levels are divided into three tiers: 1-33, 33-66 and 66-99. Each tier
 * increases the capture difficulty linearly from no penalty at the start of
 * the tier to a 50% penalty at the end.
 */
export function levelDifficultyMultiplier(level: number): number {
  const tiers = [
    { start: 1, end: 33 },
    { start: 33, end: 66 },
    { start: 66, end: 99 },
  ] as const
  const tier = tiers.find(t => level >= t.start && level <= t.end)
  if (!tier) {
    return level > 99
      ? 0.5
      : 1
  }

  const progress = (level - tier.start) / (tier.end - tier.start)
  const clamped = Math.min(1, Math.max(0, progress))
  return 1 - 0.5 * clamped
}
