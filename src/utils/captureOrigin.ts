import type { CaptureOrigin, CaptureSource, DexShlagemon } from '~/type/shlagemon'
import { allShlagemons } from '~/data/shlagemons'

export const CAPTURE_SOURCES: readonly CaptureSource[] = ['starter', 'egg', 'gift', 'item']

/**
 * Nettoie une origine lue dans une sauvegarde : les anciennes sauvegardes n'en
 * ont pas (`undefined`, affiché « Origine inconnue »), et toute valeur
 * inattendue est ignorée plutôt que de casser le chargement.
 */
export function normalizeCaptureOrigin(raw: unknown): CaptureOrigin | undefined {
  if (!raw || typeof raw !== 'object')
    return undefined
  const { zoneId, source, baseId } = raw as Record<string, unknown>
  const origin: CaptureOrigin = {}
  if (typeof zoneId === 'string' && zoneId)
    origin.zoneId = zoneId
  else if (typeof source === 'string' && (CAPTURE_SOURCES as readonly string[]).includes(source))
    origin.source = source as CaptureSource
  else
    return undefined
  if (typeof baseId === 'string' && baseId)
    origin.baseId = baseId
  return origin
}

export type CaptureOriginView
  = | { kind: 'zone', zoneName: string, formKey?: string }
    | { kind: 'source', source: CaptureSource, formKey?: string }
    | { kind: 'unknown' }

/**
 * Texte à afficher sur la fiche. `formKey` (clé i18n du nom) n'est renseigné
 * que si le Shlagémon a évolué depuis sa capture.
 */
export function describeCaptureOrigin(
  mon: DexShlagemon,
  zones: readonly { id: string, name: string }[],
): CaptureOriginView {
  const origin = mon.captureOrigin
  if (!origin)
    return { kind: 'unknown' }
  const formKey = origin.baseId && origin.baseId !== mon.base.id
    ? allShlagemons.find(b => b.id === origin.baseId)?.name
    : undefined
  if (origin.zoneId) {
    const zone = zones.find(z => z.id === origin.zoneId)
    if (!zone)
      return { kind: 'unknown' }
    return { kind: 'zone', zoneName: zone.name, formKey }
  }
  if (origin.source)
    return { kind: 'source', source: origin.source, formKey }
  return { kind: 'unknown' }
}
