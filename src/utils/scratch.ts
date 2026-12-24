/**
 * Coup de scratch entre deux morceaux : on reprend le disque qui joue et on le
 * promène d'avant en arrière, comme le ferait la main du DJ.
 */

/** Durée du geste, en secondes. */
export const SCRATCH_SECONDS = 0.62

/**
 * Trajet de la tête de lecture : [instant du geste (0 à 1), position sur le
 * disque en secondes]. Deux allers-retours, le dernier lancé.
 */
const MOVES: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.16, 0.24],
  [0.3, -0.06],
  [0.46, 0.2],
  [0.62, -0.1],
  [1, 0.55],
]

/** Position (s) de la tête à l'instant `p` du geste, avec des demi-tours arrondis. */
export function scratchPosition(p: number): number {
  const next = MOVES.findIndex(([at]) => at >= p)
  if (next <= 0) {
    return next === 0
      ? MOVES[0][1]
      : MOVES[MOVES.length - 1][1]
  }
  const [from, a] = MOVES[next - 1]
  const [to, b] = MOVES[next]
  const k = (1 - Math.cos(Math.PI * (p - from) / (to - from))) / 2
  return a + (b - a) * k
}

/**
 * Échantillons du scratch à partir d'un canal du morceau.
 *
 * @param channel - Échantillons du morceau qui joue.
 * @param start - Instant du disque sous l'aiguille, en secondes.
 * @param rate - Fréquence d'échantillonnage.
 * @param random - Source du grain de l'aiguille.
 */
export function scratchSamples(channel: Float32Array, start: number, rate: number, random: () => number = Math.random): Float32Array {
  const length = Math.round(SCRATCH_SECONDS * rate)
  const out = new Float32Array(length)
  const origin = start * rate
  let previous = origin
  for (let i = 0; i < length; i++) {
    const p = i / length
    const at = origin + scratchPosition(p) * rate
    const index = Math.floor(at)
    const a = channel[index] ?? 0
    const b = channel[index + 1] ?? 0
    const speed = Math.min(1, Math.abs(at - previous))
    previous = at
    // Le son se tait quand le disque s'arrête ; l'aiguille frotte quand il file.
    const sample = (a + (b - a) * (at - index)) * 1.6 + (random() * 2 - 1) * 0.09
    const fade = Math.min(1, i / 200, (length - i) / 900)
    out[i] = Math.max(-1, Math.min(1, sample * speed * fade))
  }
  return out
}
