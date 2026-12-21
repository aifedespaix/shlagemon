import type { MotionGesture } from '~/utils/motionGestures'
import { createGravityFilter, createMotionDetector } from '~/utils/motionGestures'

/** Le navigateur expose-t-il les capteurs de mouvement ? (faux au rendu serveur) */
export function isMotionSupported(): boolean {
  return typeof window !== 'undefined' && typeof DeviceMotionEvent !== 'undefined'
}

/**
 * Demande l'accès aux capteurs. iOS l'exige via un geste de l'utilisateur
 * (`DeviceMotionEvent.requestPermission`) ; ailleurs l'accès est direct.
 */
export async function requestMotionPermission(): Promise<boolean> {
  if (!isMotionSupported())
    return false
  const ctor = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> }
  if (typeof ctor.requestPermission !== 'function')
    return true
  try {
    return (await ctor.requestPermission()) === 'granted'
  }
  catch {
    return false
  }
}

/** Le jeu est-il masqué par une modale ouverte ? Les gestes sont alors ignorés. */
export function isModalOpen(): boolean {
  return typeof document !== 'undefined' && !!document.querySelector('dialog[open]')
}

/**
 * Écoute `devicemotion` tant que `enabled` est vrai (réglage activé) et reconnaît
 * les gestes lancer / secousse. `onGesture` n'est pas appelé quand une modale est ouverte
 * ou quand l'onglet est caché.
 */
export function useMotionGestures(options: {
  enabled: MaybeRefOrGetter<boolean>
  sensitivity: MaybeRefOrGetter<number>
  onGesture: (gesture: MotionGesture) => void
  /** Reçoit tous les gestes, même modale ouverte (zone de test des Paramètres). */
  onAnyGesture?: (gesture: MotionGesture) => void
  /** Reçoit aussi l'intensité instantanée (m/s²), pour la zone de test. */
  onIntensity?: (magnitude: number) => void
}) {
  const detector = createMotionDetector({
    sensitivity: toValue(options.sensitivity),
  })
  let removeGravity = createGravityFilter()

  function onMotion(event: DeviceMotionEvent) {
    let a = event.acceleration
    let x: number
    let y: number
    let z: number
    if (a && a.x != null && a.y != null && a.z != null) {
      x = a.x
      y = a.y
      z = a.z
    }
    else {
      a = event.accelerationIncludingGravity
      if (!a || a.x == null || a.y == null || a.z == null)
        return
      const f = removeGravity(a.x, a.y, a.z)
      x = f.x
      y = f.y
      z = f.z
    }
    options.onIntensity?.(Math.hypot(x, y, z))
    const gesture = detector.push({
      t: performance.now(),
      x,
      y,
      z,
    })
    if (!gesture)
      return
    options.onAnyGesture?.(gesture)
    if (document.hidden || isModalOpen())
      return
    options.onGesture(gesture)
  }

  watch(() => toValue(options.sensitivity), v => detector.setSensitivity(v))
  watchEffect((onCleanup) => {
    if (!isMotionSupported() || !toValue(options.enabled))
      return
    detector.reset()
    removeGravity = createGravityFilter()
    window.addEventListener('devicemotion', onMotion)
    onCleanup(() => window.removeEventListener('devicemotion', onMotion))
  })
}
