import type { CouchSeat } from './couch'
import type { ExpeditionMissionId } from './laboratoryExpedition'
import { couchProgress, couchRemainingMs } from './couch'

/** Ce qu'un Shlagémon occupé est en train de faire. */
export type ShlagemonActivityKind = 'expedition' | 'dojo' | 'breeding' | 'couch' | 'unknown'

export interface ShlagemonActivity {
  kind: ShlagemonActivityKind
  /** Terminé : en attente d'être récupéré. */
  ready: boolean
  /** Temps restant en ms (0 si terminé ou inconnu). */
  remainingMs: number
  /** Avancement de 0 à 1 (1 si terminé ; 0 si le début est inconnu). */
  progress: number
  /** Expédition : mission choisie. */
  mission?: ExpeditionMissionId
  /** Dojo : rareté visée (absente si l'entraînement ne la fait pas monter). */
  targetRarity?: number
}

interface TimedJob { endsAt: number, startedAt?: number, status?: 'running' | 'completed' }

export interface ActivitySources {
  expeditions: readonly (TimedJob & { monIds: string[], mission: ExpeditionMissionId })[]
  dojoJobs: Readonly<Record<string, (TimedJob & { targetRarity: number, points?: number }) | undefined>>
  breedingJobs: Readonly<Record<string, (TimedJob & { monId: string }) | undefined>>
  couchSeats: readonly CouchSeat[]
  now: number
}

function timing(job: TimedJob, now: number) {
  const remainingMs = Math.max(0, job.endsAt - now)
  const ready = job.status === 'completed' || remainingMs === 0
  const total = job.startedAt === undefined
    ? 0
    : job.endsAt - job.startedAt
  const progress = ready
    ? 1
    : total > 0
      ? Math.min(1, Math.max(0, 1 - remainingMs / total))
      : 0
  return { ready, remainingMs, progress }
}

/**
 * Détermine l'occupation d'un Shlagémon à partir des activités en cours
 * (expédition du labo, dojo, élevage, canapé de Caillou). Renvoie `null` s'il est libre.
 *
 * @param monId Identifiant du Shlagémon.
 * @param busy Drapeau `busy` du Shlagémon : sans lui, il est libre.
 * @param src Activités en cours.
 */
export function resolveShlagemonActivity(monId: string, busy: boolean | undefined, src: ActivitySources): ShlagemonActivity | null {
  if (!busy)
    return null
  const exp = src.expeditions.find(e => e.monIds.includes(monId))
  if (exp) {
    return {
      kind: 'expedition',
      mission: exp.mission,
      ...timing(exp, src.now),
    }
  }
  const dojo = src.dojoJobs[monId]
  if (dojo) {
    return {
      kind: 'dojo',
      targetRarity: dojo.points === 0
        ? undefined
        : dojo.targetRarity,
      ...timing(dojo, src.now),
    }
  }
  const breeding = Object.values(src.breedingJobs).find(j => j?.monId === monId)
  if (breeding) {
    return {
      kind: 'breeding',
      ...timing(breeding, src.now),
    }
  }
  const seat = src.couchSeats.find(s => s.monId === monId)
  if (seat) {
    const remainingMs = couchRemainingMs(seat, src.now)
    return {
      kind: 'couch',
      ready: remainingMs === 0,
      remainingMs,
      progress: couchProgress(seat, src.now),
    }
  }
  return {
    kind: 'unknown',
    ready: false,
    remainingMs: 0,
    progress: 0,
  }
}
