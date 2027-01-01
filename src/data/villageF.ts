import type { SavageZoneId, VillageZoneId } from '~/type/zone'
import { GUARDS_SWING, RULES } from '~/utils/villageF/raid/level'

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

/** La cour à infiltrer : toujours la même pour une zone, pour pouvoir faire mieux. */
export const VF_YARDS: Record<VfMissionId, { level: number, seed: number }> = {
  paume: { level: 2, seed: 3 },
  boule: { level: 4, seed: 11 },
}

/** La douane retire ou ajoute au plus trois gardes. */
export const VF_GUARDS_SWING = GUARDS_SWING

/** Nombre de gardes dans la cour, `bonus` = contacts admis moins fachos admis. */
export function vfGuards(id: VfMissionId, bonus = 0) {
  const { rond, ...others } = RULES(VF_YARDS[id].level).guards as Record<string, number>
  return Math.max(1, rond - bonus) + Object.values(others).reduce((sum, n) => sum + n, 0)
}

/** Trois murs tagués au plus comptent ; chacun ralentit la détection des gardes. */
export const VF_TAGS_MAX = 3
export const VF_TAG_SLOWDOWN = 0.15

/** Où l'île sort de l'eau sur la carte du monde, à l'est. */
export const VF_POSITION: readonly [number, number] = [-124, 158]

/** La zone sauvage reliée à l'île : on embarque au large du Pâturage Crado. */
export const VF_ANCHOR = 'paturage-crado' satisfies SavageZoneId

/** Le ponton, là où le chemin du Pâturage atteint la côte est. */
export const VF_PORT: readonly [number, number] = [-143, 109.5]

/** La route maritime, du ponton jusqu'à l'île. */
export const VF_SEA_ROUTE: readonly (readonly [number, number])[] = [
  VF_PORT,
  [-140, 122],
  [-132, 133],
  [-128, 146],
  VF_POSITION,
]

/** Victoires avant que la bouteille à la mer, et sa carte, ne tombent dans le filet. */
export const VF_BOTTLE_WINS = 10
