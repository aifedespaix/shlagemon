import type { VfMissionId } from '~/data/villageF'
import type { Liberation } from '~/data/villageOccupation'
import { occupations } from '~/data/villageOccupation'
import { useVillageFStore } from '~/stores/villageF'

/** Taille de chaque bonus de village libéré. */
export const LIBERATION_RATE: Record<Liberation, number> = {
  dollars: 0.1,
  xp: 0.1,
  shop: 0.2,
  eggs: 0.25,
  breeding: 0.25,
  dojo: 0.25,
  shlagpur: 0.1,
}

const missionOf: Partial<Record<Liberation, VfMissionId>> = Object.fromEntries(Object.values(occupations).map(o => [o.reward, o.mission]))

/** Le multiplicateur du bonus : au-dessus de 1 pour un gain, en dessous pour un prix ou une durée. */
export function liberationFactor(reward: Liberation): number {
  const mission = missionOf[reward]
  if (!mission || !useVillageFStore().free(mission))
    return 1
  const rate = LIBERATION_RATE[reward]
  return reward === 'dollars' || reward === 'xp' || reward === 'shlagpur'
    ? 1 + rate
    : 1 - rate
}
