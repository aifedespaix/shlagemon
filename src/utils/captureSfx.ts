import type { CaptureSfxKind } from '~/utils/synthSfx'

/** Ce que le son du résultat doit savoir de la tentative. */
export interface CaptureOutcome {
  /** La balle a tenu. */
  success: boolean
  /** L'espèce est déjà dans le Shlagédex (la capture sert de doublon). */
  duplicate: boolean
  /** L'ennemi capturé est un shiny. */
  shiny: boolean
}

/**
 * Son du résultat d'une capture : échec (« boing »), shiny (arpège scintillant,
 * prioritaire même sur un doublon), doublon (note neutre) ou capture classique (jingle).
 */
export function captureResultSfx({ success, duplicate, shiny }: CaptureOutcome): CaptureSfxKind {
  if (!success)
    return 'capFail'
  if (shiny)
    return 'capShiny'
  return duplicate
    ? 'capDupe'
    : 'capCatch'
}

/** Son de la n-ième secousse (1, 2 ou 3) : la hauteur monte à chaque secousse. */
export function captureShakeSfx(n: number): CaptureSfxKind {
  if (n <= 1)
    return 'capShake1'
  return n === 2
    ? 'capShake2'
    : 'capShake3'
}
