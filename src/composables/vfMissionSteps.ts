import type { VfMissionId } from '~/data/villageF'
import { vfNeeds } from '~/data/villageF'

export interface VfStep {
  id: 'radio' | 'wins' | 'captures' | 'tags' | 'customs' | 'raid'
  done: boolean
  n: number
  max: number
}

/** Les étapes d'un village, dans l'ordre, avec où l'on en est. */
export function vfMissionSteps(mission: VfMissionId): VfStep[] {
  const vf = useVillageFStore()
  const need = vfNeeds(mission)
  const freed = vf.free(mission)
  function step(id: VfStep['id'], value: number, max = 1): VfStep {
    const n = freed
      ? max
      : Math.min(value, max)
    return { id, done: n >= max, n, max }
  }
  if (vf.fallen[mission]) {
    return [
      step('raid', 0),
    ]
  }
  return [
    step('radio', Number(!!vf.radio[mission])),
    ...need.wins
      ? [
          step('wins', vf.wins[mission] ?? 0, need.wins),
        ]
      : [],
    ...need.captures
      ? [
          step('captures', vf.captures[mission] ?? 0, need.captures),
        ]
      : [],
    ...need.tags
      ? [
          step('tags', vf.tags[mission] ?? 0, need.tags),
        ]
      : [],
    ...need.customs
      ? [
          step('customs', Number(vf.customs[mission] !== undefined)),
        ]
      : [],
    step('raid', Number(freed)),
  ]
}
