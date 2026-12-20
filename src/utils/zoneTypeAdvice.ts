import type { BaseShlagemon, TypeName } from '~/type'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { getTypeMultiplier } from '~/utils/combat'

export interface TypeAdvice {
  type: TypeName
  /** Average damage multiplier against the species of the zone. */
  average: number
  /** Species hit super effectively. */
  superCount: number
  /** Species resisting this type. */
  resistedCount: number
}

/** Damage multiplier of an attack type against a species (every type of the species multiplies). */
function against(attack: TypeName, mon: BaseShlagemon): number {
  return mon.types.reduce((acc, def) => acc * getTypeMultiplier(attack, def.id).multiplier, 1)
}

/**
 * Attack types to favour in a zone, best first: the ones hitting the species of the zone
 * the hardest on average (same table as the fights). Empty when no type beats neutral.
 */
export function zoneTypeAdvice(mons: readonly BaseShlagemon[], max = 3): TypeAdvice[] {
  if (!mons.length)
    return []
  const list = (Object.keys(shlagemonTypes) as TypeName[]).map((type) => {
    const mults = mons.map(m => against(type, m))
    return {
      type,
      average: mults.reduce((a, b) => a + b, 0) / mults.length,
      superCount: mults.filter(x => x > 1).length,
      resistedCount: mults.filter(x => x < 1).length,
    }
  })
  return list
    .filter(a => a.average > 1)
    .sort((a, b) => b.average - a.average || b.superCount - a.superCount)
    .slice(0, max)
}
