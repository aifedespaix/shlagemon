/** Phase de la séquence de capture (pour l'affichage de la carte et de la languette). */
export type CapturePhase = 'throw' | 'land' | 'shake' | 'caught' | 'escape'

/** État publié par la languette pendant une tentative, lu par la carte de l'ennemi. */
export interface CaptureState {
  phase: CapturePhase
  /** Numéro de la secousse en cours (1–3), 0 hors secousse. */
  n: number
  /** Nombre de secousses que fera la balle (3 si capture réussie). */
  shakes: number
}

/** État d'un segment de la barre de progression. */
export type CaptureSegment = 'todo' | 'active' | 'done' | 'fail' | 'skip'

/** Durée (ms) de chaque segment : lancer, aspiration, puis trois secousses. */
export const CAPTURE_SEGMENT_MS = [750, 720, 750, 750, 750] as const

/**
 * Segments de la barre : Lancer, Aspiration, Secousse 1, 2, 3. La barre montre
 * l'avancement sans révéler l'issue ; un échec marque le segment où ça casse
 * et barre le reste.
 */
export function captureSegments(state: CaptureState): CaptureSegment[] {
  const segs: CaptureSegment[] = ['todo', 'todo', 'todo', 'todo', 'todo']
  const { phase, n, shakes } = state
  if (phase === 'throw') {
    segs[0] = 'active'
  }
  else if (phase === 'land') {
    segs[0] = 'done'
    segs[1] = 'active'
  }
  else if (phase === 'shake') {
    segs[0] = 'done'
    segs[1] = 'done'
    for (let k = 1; k < n; k++)
      segs[1 + k] = 'done'
    segs[1 + n] = 'active'
  }
  else if (phase === 'caught') {
    segs.fill('done')
  }
  else {
    for (let k = 0; k <= 1 + shakes; k++)
      segs[k] = 'done'
    segs[1 + shakes] = 'fail'
    for (let k = 2 + shakes; k < 5; k++)
      segs[k] = 'skip'
  }
  return segs
}
