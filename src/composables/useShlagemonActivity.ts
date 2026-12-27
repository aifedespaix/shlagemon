import type { DexShlagemon } from '~/type/shlagemon'
import { resolveShlagemonActivity } from '~/utils/shlagemonActivity'

/**
 * Libellé d'occupation d'un Shlagémon (où il est, ce qu'il fait, temps restant).
 * Source unique pour l'infobulle du Shlagédex et la fiche détail.
 */
export function useShlagemonActivity() {
  const { t } = useI18n()
  const { formatDuration } = useFormatDuration()
  const expeditions = useLaboratoryExpeditionStore()
  const dojo = useDojoStore()
  const breeding = useBreedingStore()
  const couch = useCouchStore()

  function describe(mon: Pick<DexShlagemon, 'id' | 'busy'>): { kind: string, title: string, detail: string, text: string, ready: boolean, remainingMs: number, progress: number } | null {
    const a = resolveShlagemonActivity(mon.id, mon.busy, {
      expeditions: expeditions.expeditions,
      dojoJobs: dojo.byMonId,
      breedingJobs: breeding.byType,
      couchSeats: couch.seats,
      now: Date.now(),
    })
    if (!a)
      return null
    const k = 'composables.useShlagemonActivity'
    let title = t(`${k}.unknown`)
    if (a.kind === 'expedition') {
      title = t(`${k}.expedition`, {
        mission: t(`components.laboratory.Expeditions.missions.${a.mission}.name`),
      })
    }
    else if (a.kind === 'dojo') {
      title = a.targetRarity === undefined
        ? t(`${k}.dojoForm`)
        : t(`${k}.dojo`, { rarity: a.targetRarity })
    }
    else if (a.kind === 'breeding') {
      title = t(`${k}.breeding`)
    }
    else if (a.kind === 'couch') {
      title = t(`${k}.couch`)
    }
    let detail = ''
    if (a.kind !== 'unknown') {
      detail = a.ready
        ? t(`${k}.ready`)
        : t(`${k}.remaining`, {
            time: formatDuration(Math.ceil(a.remainingMs / 1000)),
          })
    }
    return {
      kind: a.kind,
      title,
      detail,
      ready: a.ready,
      remainingMs: a.remainingMs,
      progress: a.progress,
      text: detail
        ? `${title}. ${detail}`
        : title,
    }
  }

  return { describe }
}
