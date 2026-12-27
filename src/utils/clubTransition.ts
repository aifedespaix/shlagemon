/**
 * L'élan de la salle, de 0 (tout le monde immobile) à 1 (à fond). Au changement
 * de disque : la piste se calme, les danseurs se relaient pendant qu'ils sont à
 * l'arrêt, puis reprennent doucement quand le nouveau morceau s'entend.
 */
export type ClubPhase = 'settle' | 'swap' | 'wait' | 'ramp' | 'play'

export interface ClubFlow {
  phase: ClubPhase
  /** Temps passé dans la phase, en ms. */
  time: number
  amp: number
}

/** Durées, en ms. */
export const SETTLE_MS = 650
export const SWAP_MS = 250
/** Sans un son (coupé, hors ligne), la salle repart quand même. */
export const WAIT_MS = 2500
export const RAMP_MS = 4500
/** Sur un break, les pas sont deux fois plus petits. */
const CALM_AMP = 0.5

export function startFlow(): ClubFlow {
  return { phase: 'wait', time: 0, amp: 0 }
}

/** Le disque change : la salle se calme depuis là où elle en est. */
export function changeRecord(flow: ClubFlow): ClubFlow {
  if (flow.phase === 'swap' || flow.phase === 'wait') {
    return {
      ...flow,
      phase: 'settle',
      time: 0,
      amp: 0,
    }
  }
  return { ...flow, phase: 'settle', time: 0 }
}

/**
 * Avance de `dt` ms.
 *
 * @param flow - État avant le pas.
 * @param dt - Durée écoulée, en ms.
 * @param heard - Le morceau demandé s'entend.
 * @param calm - Passage calme du morceau.
 */
export function stepFlow(flow: ClubFlow, dt: number, heard: boolean, calm: boolean): ClubFlow {
  const time = flow.time + dt
  const target = calm
    ? CALM_AMP
    : 1
  const next = (phase: ClubPhase, amp = flow.amp): ClubFlow => ({ phase, time: 0, amp })
  switch (flow.phase) {
    case 'settle': {
      const amp = Math.max(0, flow.amp - dt / SETTLE_MS)
      return amp
        ? { phase: 'settle', time, amp }
        : next('swap', 0)
    }
    case 'swap':
      return time >= SWAP_MS
        ? next('wait')
        : { ...flow, time }
    case 'wait':
      return heard || time >= WAIT_MS
        ? next('ramp')
        : { ...flow, time }
    case 'ramp': {
      // Départ en douceur, puis ça prend vraiment.
      const amp = Math.min(1, time / RAMP_MS) ** 1.7 * target
      return time >= RAMP_MS
        ? next('play', target)
        : { phase: 'ramp', time, amp }
    }
    default: {
      const move = dt / 800
      return { phase: 'play', time, amp: flow.amp + Math.max(-move, Math.min(move, target - flow.amp)) }
    }
  }
}

/**
 * Creux d'un demi-temps autour de chaque changement de pas : tout le monde passe
 * par la pose neutre, un pas ne saute jamais sur le suivant.
 *
 * @param into - Temps écoulé depuis le début de la phrase, en ms.
 * @param phraseMs - Durée d'une phrase.
 * @param beatMs - Durée d'un temps.
 */
export function stepEnvelope(into: number, phraseMs: number, beatMs: number): number {
  const edge = Math.min(into, phraseMs - into) / (beatMs / 2)
  const t = Math.max(0, Math.min(1, edge))
  return t * t * (3 - 2 * t)
}
