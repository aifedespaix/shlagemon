/**
 * Le canapé de Caillou : règles pures (aucun store).
 *
 * Un Shlagémon posé devant la télé perd un niveau par minute, en continu : sa
 * barre d'XP se vide d'1/60 par seconde puis il redescend d'un niveau, barre
 * pleine. Il se lève tout seul en arrivant au niveau demandé. On suit donc une
 * « position » fractionnaire (niveau + part d'XP) qui décroît avec l'horloge,
 * ce qui marche aussi hors ligne.
 */
import { xpForLevel } from './dexFactory'

/** Nombre de places sur le canapé. */
export const COUCH_SEATS = 4

/** Temps pour perdre un niveau, en millisecondes. */
export const COUCH_MS_PER_LEVEL = 60_000

/** Une place occupée. */
export interface CouchSeat {
  readonly monId: string
  readonly startedAt: number
  /** Niveau + part d'XP au moment de s'asseoir (ex. 42,5 = niveau 42, mi-barre). */
  readonly from: number
  /** Niveau où il se lève, barre vide. */
  readonly target: number
}

/** Part de la barre d'XP du niveau en cours, entre 0 et 1 (exclu). */
export function xpRatio(lvl: number, xp: number): number {
  const need = xpForLevel(lvl)
  if (need <= 0)
    return 0
  return Math.min(0.999, Math.max(0, xp / need))
}

/** Position fractionnaire de départ d'un Shlagémon. */
export function couchStart(lvl: number, xp: number): number {
  return lvl + xpRatio(lvl, xp)
}

/** Position à l'instant `now` : décroît d'un niveau par minute, bornée à la cible. */
export function couchPosition(seat: CouchSeat, now: number): number {
  const elapsed = Math.max(0, now - seat.startedAt)
  return Math.max(seat.target, seat.from - elapsed / COUCH_MS_PER_LEVEL)
}

/** Niveau et XP d'un Shlagémon assis, à l'instant `now`. */
export function couchState(seat: CouchSeat, now: number): { lvl: number, ratio: number, xp: number, done: boolean } {
  const p = couchPosition(seat, now)
  if (p <= seat.target) {
    return {
      lvl: seat.target,
      ratio: 0,
      xp: 0,
      done: true,
    }
  }
  const lvl = Math.floor(p)
  const ratio = p - lvl
  return {
    lvl,
    ratio,
    xp: Math.floor(ratio * xpForLevel(lvl)),
    done: false,
  }
}

/** Temps restant avant qu'il se lève, en millisecondes. */
export function couchRemainingMs(seat: CouchSeat, now: number): number {
  return Math.max(0, (couchPosition(seat, now) - seat.target) * COUCH_MS_PER_LEVEL)
}

/** Durée totale de la séance, en millisecondes. */
export function couchDurationMs(from: number, target: number): number {
  return Math.max(0, (from - target) * COUCH_MS_PER_LEVEL)
}

/** Avancement de la séance, entre 0 et 1. */
export function couchProgress(seat: CouchSeat, now: number): number {
  const total = seat.from - seat.target
  if (total <= 0)
    return 1
  return Math.min(1, Math.max(0, (seat.from - couchPosition(seat, now)) / total))
}

/** Chaînes de la télé : chacune a son ambiance sonore et son habillage. */
export const COUCH_CHANNELS = ['reality', 'weird', 'shop', 'drama'] as const
export type CouchChannel = typeof COUCH_CHANNELS[number]

let lastChannel: CouchChannel | null = null

/** Chaîne au hasard, jamais la même deux visites de suite. */
export function pickChannel(random: () => number = Math.random): CouchChannel {
  const pool = COUCH_CHANNELS.filter(c => c !== lastChannel)
  const channel = pool[Math.floor(random() * pool.length)]
  lastChannel = channel
  return channel
}

/** Chaîne suivante quand on zappe. */
export function nextChannel(channel: CouchChannel): CouchChannel {
  const next = COUCH_CHANNELS[(COUCH_CHANNELS.indexOf(channel) + 1) % COUCH_CHANNELS.length]
  lastChannel = next
  return next
}
