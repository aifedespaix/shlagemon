import type { VfMissionId } from '~/data/villageF'

export type VfPlanState = 'held' | 'going' | 'freed' | 'fallen'

/** Où en est un village, pour le tampon de son plan. */
export function vfPlanState(mission: VfMissionId): VfPlanState {
  const vf = useVillageFStore()
  if (vf.free(mission))
    return 'freed'
  if (vf.fallen[mission])
    return 'fallen'
  return vfMissionSteps(mission).some(s => s.done)
    ? 'going'
    : 'held'
}
