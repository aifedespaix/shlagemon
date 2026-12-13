import type { ExpeditionTierId } from './laboratoryExpedition'

/** Ce qu'un Shlagémon occupé est en train de faire. */
export type ShlagemonActivityKind = 'expedition' | 'dojo' | 'breeding' | 'unknown'

export interface ShlagemonActivity {
  kind: ShlagemonActivityKind
  /** Terminé : en attente d'être récupéré. */
  ready: boolean
  /** Temps restant en ms (0 si terminé ou inconnu). */
  remainingMs: number
  /** Expédition : palier choisi. */
  tier?: ExpeditionTierId
  /** Dojo : points de rareté visés. */
  targetRarity?: number
}

interface TimedJob { endsAt: number, status?: 'running' | 'completed' }

export interface ActivitySources {
  expeditions: readonly (TimedJob & { monId: string, tier: ExpeditionTierId })[]
  dojoJobs: Readonly<Record<string, (TimedJob & { targetRarity: number }) | undefined>>
  breedingJobs: Readonly<Record<string, (TimedJob & { monId: string }) | undefined>>
  now: number
}

function timing(job: TimedJob, now: number) {
  const remainingMs = Math.max(0, job.endsAt - now)
  return { ready: job.status === 'completed' || remainingMs === 0, remainingMs }
}

/**
 * Détermine l'occupation d'un Shlagémon à partir des activités en cours
 * (expédition du labo, dojo, élevage). Renvoie `null` s'il est libre.
 *
 * @param monId Identifiant du Shlagémon.
 * @param busy Drapeau `busy` du Shlagémon : sans lui, il est libre.
 * @param src Activités en cours.
 */
export function resolveShlagemonActivity(monId: string, busy: boolean | undefined, src: ActivitySources): ShlagemonActivity | null {
  if (!busy)
    return null
  const exp = src.expeditions.find(e => e.monId === monId)
  if (exp) {
    return {
      kind: 'expedition',
      tier: exp.tier,
      ...timing(exp, src.now),
    }
  }
  const dojo = src.dojoJobs[monId]
  if (dojo) {
    return {
      kind: 'dojo',
      targetRarity: dojo.targetRarity,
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
  return { kind: 'unknown', ready: false, remainingMs: 0 }
}
