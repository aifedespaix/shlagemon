import { LAB_OBJECTIVE_VISIBLE_FROM, LAB_UNLOCK_SPECIES } from '~/utils/labObjective'

/** Progress towards the laboratory, the main goal of the late game. */
export function useLabObjective() {
  const dex = useShlagedexStore()
  const laboratory = useLaboratoryStore()

  const total = LAB_UNLOCK_SPECIES
  const owned = computed(() => Math.min(
    total,
    dex.shlagemons.filter(m => m.base.speciality !== 'legendary').length,
  ))
  const remaining = computed(() => total - owned.value)
  const locked = computed(() => !laboratory.isUnlocked)
  const visible = computed(() => locked.value && dex.shlagemons.length >= LAB_OBJECTIVE_VISIBLE_FROM)

  return {
    total,
    owned,
    remaining,
    locked,
    visible,
  }
}
