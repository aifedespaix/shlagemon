import type { SavageZoneId, VillageZoneId } from '~/type/zone'

/** Les zones tenues par les fachos, que la Résistance reprend depuis le Village F. */
export const VF_MISSIONS = [
  { id: 'paume', village: 'village-paume' },
  { id: 'boule', village: 'village-boule' },
] as const satisfies readonly { id: string, village: VillageZoneId }[]

export type VfMissionId = typeof VF_MISSIONS[number]['id']

/** Objectifs sur la carte, dans la zone sauvage qui borde le village. */
export const VF_WINS_NEEDED = 10
export const VF_CAPTURES_NEEDED = 3

export function vfWildZone(id: VfMissionId, zones: readonly { id: string, attachedTo?: string }[]): SavageZoneId {
  const village = VF_MISSIONS.find(m => m.id === id)!.village
  return zones.find(z => z.id === village)!.attachedTo as SavageZoneId
}
