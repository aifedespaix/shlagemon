import type { VillageZoneId } from '~/type/zone'

/** Villages that have a bar: every village but the laboratory. */
export type BarVillageId = Exclude<VillageZoneId, 'laboratory'>

/** i18n key of the name of each village bar. */
export const barNames: Record<BarVillageId, string> = {
  'village-veaux-du-gland': 'data.bar.bars.village-veaux-du-gland',
  'village-boule': 'data.bar.bars.village-boule',
  'village-paume': 'data.bar.bars.village-paume',
  'village-caca-boudin': 'data.bar.bars.village-caca-boudin',
  'village-cassos-land': 'data.bar.bars.village-cassos-land',
  'village-clitoland': 'data.bar.bars.village-clitoland',
  'village-giga-schlag': 'data.bar.bars.village-giga-schlag',
}

/** Whether a village has a bar. */
export function hasBar(villageId: string): villageId is BarVillageId {
  return villageId in barNames
}
