import { isMotionReduced } from '~/utils/motion'

/** Temps de chaque moitié du volet : la vague monte, puis se retire. */
const HALF_MS = 220

const phase = ref<'idle' | 'cover' | 'reveal'>('idle')
let timer: ReturnType<typeof setTimeout> | undefined

function still() {
  return typeof window === 'undefined' || isMotionReduced()
}

/**
 * Le petit volet de vagues du Village F : on y arrive et on en repart par la
 * mer, sans rejouer la traversée. Dessiné par `VillageFWaves`, dans la grille.
 */
export function useVillageFWaves() {
  /** L'écran vient de changer : la vague le découvre. */
  function reveal() {
    clearTimeout(timer)
    if (still()) {
      phase.value = 'idle'
      return
    }
    phase.value = 'reveal'
    timer = setTimeout(() => (phase.value = 'idle'), HALF_MS)
  }

  /** La vague recouvre l'écran, `change` s'exécute dessous, puis elle se retire. */
  function cross(change: () => void) {
    if (phase.value === 'cover')
      return
    clearTimeout(timer)
    if (still()) {
      phase.value = 'idle'
      change()
      return
    }
    phase.value = 'cover'
    timer = setTimeout(() => {
      change()
      reveal()
    }, HALF_MS)
  }

  return {
    phase: readonly(phase),
    reveal,
    cross,
  }
}
