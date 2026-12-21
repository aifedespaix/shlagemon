/**
 * Détection de gestes au mouvement du téléphone (DeviceMotion), sans dépendance
 * au navigateur : on lui envoie des échantillons d'accélération, elle dit quand
 * un geste est reconnu. Testable, avec toutes les constantes en tête de fichier.
 *
 * - `hit` : secousse. Chaque aller-retour ample (n'importe quel axe) compte pour
 *   un coup. Il faut au moins 2 inversions rapides pour entrer en « mode
 *   secousse » ; ensuite chaque nouvelle inversion frappe, au rythme du poignet,
 *   avec seulement un court délai entre deux coups.
 * - `throw` : lancer de ball. Une seule grosse impulsion, suivie du calme
 *   (pas de contre-mouvement marqué pendant THROW_CALM_MS). Jamais pendant une série
 *   de secousses, et inversement. En cas de doute, rien ne se passe.
 */
export type MotionGesture = 'throw' | 'hit'

export interface MotionSample {
  /** Horodatage en ms. */
  t: number
  /** Accélération en m/s², gravité retirée. */
  x: number
  y: number
  z: number
}

export interface MotionDetectorOptions {
  /** 1 (peu sensible) à 5 (très sensible). 3 par défaut. */
  sensitivity?: number
}

/** Seuils de base à sensibilité 3 (m/s², gravité retirée). */
/** Un pic de secousse doit dépasser ceci. */
export const HIT_THRESHOLD = 13
/** L'impulsion d'un lancer doit dépasser ceci (plus sec qu'une secousse). */
export const THROW_THRESHOLD = 18
/** Deux pics d'inversion successifs doivent être séparés de moins que ça pour former une série. */
export const STROKE_WINDOW_MS = 450
/** Nombre de pics alternés (2 inversions) pour déclencher la série. */
export const SHAKE_MIN_PEAKS = 3
/** Délai minimal entre deux coups à sensibilité 3 (réglable par la sensibilité). */
export const HIT_GAP_MS = 140
/** Calme exigé après l'impulsion d'un lancer. */
export const THROW_CALM_MS = 400
/** Un contre-mouvement plus faible que cette part de l'impulsion est toléré (le poignet qui freine). */
export const THROW_COUNTER_RATIO = 0.5
/** Après une série de coups, aucun lancer pendant ce délai. */
export const THROW_LOCK_AFTER_HIT_MS = 900
/** Après un lancer, rien pendant ce délai. */
export const THROW_COOLDOWN_MS = 1200
/** Écart minimal entre deux pics distincts. */
const PEAK_GAP_MS = 40

/** Facteur appliqué aux seuils : sensibilité 1 → ×1,5 ; 3 → ×1 ; 5 → ×0,5. */
export function sensitivityFactor(sensitivity: number): number {
  const s = Math.min(5, Math.max(1, sensitivity))
  return 1.5 - 0.25 * (s - 1)
}

/** Retire la gravité d'un échantillon `accelerationIncludingGravity` (filtre passe-haut simple). */
export function createGravityFilter(alpha = 0.9) {
  let gx = 0
  let gy = 0
  let gz = 0
  let ready = false
  return (x: number, y: number, z: number) => {
    if (!ready) {
      gx = x
      gy = y
      gz = z
      ready = true
    }
    gx = alpha * gx + (1 - alpha) * x
    gy = alpha * gy + (1 - alpha) * y
    gz = alpha * gz + (1 - alpha) * z
    return { x: x - gx, y: y - gy, z: z - gz }
  }
}

interface Peak {
  t: number
  mag: number
  x: number
  y: number
  z: number
}

export function createMotionDetector(options: MotionDetectorOptions = {}) {
  let factor = sensitivityFactor(options.sensitivity ?? 3)
  /** Pics récents (même sens ou non), du plus ancien au plus récent. */
  let peaks: Peak[] = []
  let prev: Peak | null = null
  let rising = false
  let shaking = false
  let lastHitAt = Number.NEGATIVE_INFINITY
  let lastThrowAt = Number.NEGATIVE_INFINITY
  /** Pic candidat à un lancer, en attente du calme. */
  let candidate: Peak | null = null

  function reset() {
    peaks = []
    prev = null
    rising = false
    shaking = false
    candidate = null
  }

  /** Un nouveau pic vient d'être établi : renvoie un coup si c'est une inversion de série. */
  function onPeak(p: Peak): MotionGesture | null {
    const hitFloor = HIT_THRESHOLD * factor
    const last = peaks[peaks.length - 1]
    // Série interrompue : trop de temps depuis le dernier pic.
    if (last && p.t - last.t > STROKE_WINDOW_MS) {
      shaking = false
      peaks = []
    }
    const before = peaks[peaks.length - 1]
    peaks.push(p)
    if (peaks.length > 8)
      peaks.shift()
    if (p.mag < hitFloor)
      return null
    const reversed = !!before && before.mag >= hitFloor && before.x * p.x + before.y * p.y + before.z * p.z < 0
    if (!reversed) {
      // Même sens que le précédent : une nouvelle impulsion, candidate au lancer.
      if (!shaking && p.mag >= THROW_THRESHOLD * factor)
        candidate = p
      return null
    }
    if (!shaking) {
      // Entrée en série : 2 inversions rapides (3 pics alternés).
      const n = alternatingCount(hitFloor)
      if (n < SHAKE_MIN_PEAKS)
        return null
      shaking = true
      candidate = null
    }
    if (p.t - lastHitAt < HIT_GAP_MS * factor)
      return null
    lastHitAt = p.t
    return 'hit'
  }

  /** Nombre de pics consécutifs (en finissant par le dernier) qui alternent de sens et dépassent le seuil. */
  function alternatingCount(hitFloor: number): number {
    let n = 1
    for (let i = peaks.length - 1; i > 0; i--) {
      const a = peaks[i - 1]!
      const b = peaks[i]!
      if (a.mag < hitFloor || b.mag < hitFloor || a.x * b.x + a.y * b.y + a.z * b.z >= 0)
        break
      n++
    }
    return n
  }

  /** Le lancer est confirmé quand le calme est venu après son impulsion. */
  function checkThrow(t: number): MotionGesture | null {
    if (!candidate || t - candidate.t < THROW_CALM_MS)
      return null
    const main = candidate
    candidate = null
    if (shaking || main.t - lastHitAt < THROW_LOCK_AFTER_HIT_MS)
      return null
    const after = peaks.filter(p => p.t > main.t)
    const hitFloor = HIT_THRESHOLD * factor
    // Un contre-mouvement marqué (ou une série) : ce n'est pas un lancer.
    if (after.some(p => p.mag >= Math.max(hitFloor, main.mag * THROW_COUNTER_RATIO)))
      return null
    lastThrowAt = t
    reset()
    return 'throw'
  }

  return {
    setSensitivity(value: number) {
      factor = sensitivityFactor(value)
    },
    reset,
    /** Envoie un échantillon ; renvoie le geste reconnu, sinon null. */
    push(sample: MotionSample): MotionGesture | null {
      const { t } = sample
      if (t - lastThrowAt < THROW_COOLDOWN_MS)
        return null
      const mag = Math.hypot(sample.x, sample.y, sample.z)
      const cur: Peak = {
        t,
        mag,
        x: sample.x,
        y: sample.y,
        z: sample.z,
      }
      let result: MotionGesture | null = null
      // Un pic = maximum local de la norme, au-dessus de la moitié du seuil de secousse.
      if (prev) {
        if (mag > prev.mag) {
          rising = true
        }
        else {
          if (rising && prev.mag >= HIT_THRESHOLD * factor) {
            const last = peaks[peaks.length - 1]
            if (!last || prev.t - last.t >= PEAK_GAP_MS)
              result = onPeak(prev)
          }
          rising = false
        }
      }
      prev = cur
      if (shaking && peaks.length && t - peaks[peaks.length - 1]!.t > STROKE_WINDOW_MS)
        shaking = false
      return result ?? checkThrow(t)
    },
  }
}
