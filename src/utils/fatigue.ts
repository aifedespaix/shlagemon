import type { DexShlagemon } from '~/type/shlagemon'

/** Champs de fatigue d'un Shlagémon (tous optionnels : absent = reposé). */
export type FatigueFields = Pick<DexShlagemon, 'fatigue' | 'fatigueAt' | 'exhaustedUntil' | 'resting'>

export const FATIGUE_MAX = 100
/** Récupération passive, en points de fatigue par minute (en continu, hors ligne aussi). */
export const FATIGUE_PASSIVE_PER_MIN = 1
/** Durée de l'épuisement une fois la fatigue au maximum. */
export const EXHAUSTION_MS = 24 * 60 * 60 * 1000
/** À l'auberge on récupère 60 fois plus vite : 24 h d'épuisement deviennent 24 min. */
export const REST_SPEEDUP = 60
/** Récupération à l'auberge d'un Shlagémon fatigué mais pas épuisé (points/min). */
export const FATIGUE_REST_PER_MIN = FATIGUE_MAX / (EXHAUSTION_MS / REST_SPEEDUP / 60_000)
/** Fatigue gagnée par le principal pour une victoire contre un sauvage. */
export const FATIGUE_PER_WILD_WIN = 0.15
/**
 * Fatigue nette du temps de combat (points par minute) : le principal qui se bat ne
 * récupère pas du tout (la récupération passive est annulée) et prend ce rythme en plus
 * des victoires, y compris en AFK sur une zone où les combats sont lents.
 */
export const FATIGUE_FIGHT_PER_MIN = 1.5
/** Plus long intervalle compté d'un coup (veille, onglet gelé) pour le temps de combat. */
export const FATIGUE_FIGHT_MAX_STEP_MS = 120_000
/**
 * Fatigue gagnée par le principal pour une équipe entière de dresseur, de roi ou d'arène
 * battue, quelle que soit sa taille : deux combats d'affilée montent à un peu plus de
 * 80 %, le troisième épuise.
 */
export const FATIGUE_PER_TRAINER_FIGHT = 41
/** Part de ce gain que reçoivent les Shlagémons du multi-EXP. */
export const FATIGUE_RECEIVER_RATIO = 0.5
/** Nombre de places à l'auberge. */
export const REST_SLOTS = 5
/** Un Shlagémon épuisé inflige ce quotient de ses dégâts. */
export const EXHAUSTED_DAMAGE_DIVISOR = 10
/** Au-delà de cet écart de niveaux sous le principal, le multi-EXP ne donne plus d'XP. */
export const MULTI_EXP_MAX_LEVEL_GAP = 30

/**
 * Fatigue d'une victoire : sauvage, ou un Shlagémon d'une équipe adverse, qui vaut
 * sa part du combat de dresseur.
 *
 * @param trainerTeamSize - Taille de l'équipe adverse ; absent pour un sauvage.
 */
export function fatigueForWin(trainerTeamSize?: number): number {
  return trainerTeamSize
    ? FATIGUE_PER_TRAINER_FIGHT / trainerTeamSize
    : FATIGUE_PER_WILD_WIN
}

/** Épuisé : fatigue au maximum et délai de 24 h pas encore écoulé. */
export function isExhausted(mon: FatigueFields, now: number): boolean {
  return !!mon.exhaustedUntil && now < mon.exhaustedUntil
}

/** Millisecondes restantes avant la fin de l'épuisement (0 si pas épuisé). */
export function exhaustionRemainingMs(mon: FatigueFields, now: number): number {
  return isExhausted(mon, now)
    ? (mon.exhaustedUntil as number) - now
    : 0
}

/** Fatigue actuelle (0-100), après récupération depuis la dernière mesure. */
export function fatigueOf(mon: FatigueFields, now: number): number {
  if (mon.exhaustedUntil) {
    return now < mon.exhaustedUntil
      ? FATIGUE_MAX
      : 0
  }
  const base = mon.fatigue ?? 0
  if (base <= 0)
    return 0
  const minutes = Math.max(0, now - (mon.fatigueAt ?? now)) / 60_000
  const rate = mon.resting
    ? FATIGUE_REST_PER_MIN
    : FATIGUE_PASSIVE_PER_MIN
  return Math.min(FATIGUE_MAX, Math.max(0, base - minutes * rate))
}

/** Ramène les champs à l'instant `now` (efface un épuisement terminé). */
export function settleFatigue(mon: FatigueFields, now: number): void {
  if (mon.exhaustedUntil && now >= mon.exhaustedUntil) {
    mon.exhaustedUntil = undefined
    mon.fatigue = 0
    mon.fatigueAt = now
    return
  }
  if (!mon.exhaustedUntil) {
    mon.fatigue = fatigueOf(mon, now)
    mon.fatigueAt = now
  }
}

/**
 * Ajoute de la fatigue.
 *
 * @returns `true` si le Shlagémon vient de passer à l'épuisement.
 */
export function addFatigue(mon: FatigueFields, amount: number, now: number): boolean {
  settleFatigue(mon, now)
  if (mon.exhaustedUntil || amount <= 0)
    return false
  const next = Math.min(FATIGUE_MAX, (mon.fatigue ?? 0) + amount)
  mon.fatigue = next
  mon.fatigueAt = now
  if (next >= FATIGUE_MAX) {
    mon.exhaustedUntil = now + EXHAUSTION_MS / (mon.resting ? REST_SPEEDUP : 1)
    return true
  }
  return false
}

/** Met au repos : récupération accélérée, l'épuisement restant est divisé par 60. */
export function startRest(mon: FatigueFields, now: number): void {
  settleFatigue(mon, now)
  if (mon.resting)
    return
  mon.resting = true
  if (mon.exhaustedUntil)
    mon.exhaustedUntil = now + (mon.exhaustedUntil - now) / REST_SPEEDUP
}

/** Fin du repos : le temps d'épuisement restant est de nouveau compté à vitesse normale. */
export function stopRest(mon: FatigueFields, now: number): void {
  settleFatigue(mon, now)
  if (!mon.resting)
    return
  mon.resting = false
  if (mon.exhaustedUntil)
    mon.exhaustedUntil = now + (mon.exhaustedUntil - now) * REST_SPEEDUP
}

/** Reposé à fond : plus de fatigue du tout. */
export function isRested(mon: FatigueFields, now: number): boolean {
  return fatigueOf(mon, now) <= 0
}

/**
 * Pourquoi un membre du multi-EXP ne reçoit pas d'XP, ou `null` s'il en reçoit.
 *
 * @param mon - Le membre.
 * @param principalLevel - Niveau du Shlagémon principal.
 */
export function multiExpBlock(mon: FatigueFields & { lvl: number }, principalLevel: number, now: number): 'exhausted' | 'tooLow' | null {
  if (isExhausted(mon, now))
    return 'exhausted'
  if (mon.lvl < principalLevel - MULTI_EXP_MAX_LEVEL_GAP)
    return 'tooLow'
  return null
}

/** Écart d'attaque (±20 %) en dessous duquel un remplaçant compte comme « proche ». */
export const RELIEF_ATTACK_MARGIN = 0.2

/**
 * Qui remplace un principal épuisé : l'attaque la plus proche de la sienne.
 * Si personne n'est proche, le moins fort parmi ceux au-dessus, et à défaut
 * le plus fort parmi ceux en dessous.
 *
 * @param candidates - Shlagémons disponibles (ni épuisés ni occupés).
 * @param attack - Attaque du principal, hors malus d'épuisement.
 * @param attackOf - Attaque d'un candidat.
 */
export function pickRelief<T>(candidates: readonly T[], attack: number, attackOf: (mon: T) => number): T | undefined {
  const ranked = candidates
    .map(mon => ({
      mon,
      value: attackOf(mon),
    }))
    .sort((a, b) => a.value - b.value)
  const gap = (value: number) => Math.abs(value - attack)
  const closest = [...ranked].sort((a, b) => gap(a.value) - gap(b.value) || b.value - a.value)[0]
  if (closest && gap(closest.value) <= attack * RELIEF_ATTACK_MARGIN)
    return closest.mon
  return (ranked.find(c => c.value >= attack) ?? closest)?.mon
}

/** « 23 h 12 » au-dessus d'une heure, « 12 min » en dessous, « < 1 min » tout en bas. */
export function formatRemaining(ms: number): string {
  const minutes = Math.ceil(ms / 60_000)
  if (minutes <= 0)
    return '< 1 min'
  if (minutes < 60)
    return `${minutes} min`
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}
