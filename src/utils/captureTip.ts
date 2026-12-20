import type { DuplicateOutcome } from '~/utils/captureInterest'
import { formatChance } from '~/utils/captureDisplay'
import { formatCompact } from '~/utils/formatCompact'

/** Textes courts de la tuile (déjà traduits). */
export interface CaptureTipLabels {
  capture: string
  rarity: string
  level: string
  fresh: string
  max: string
  shiny: string
}

/** Données de la tuile de capture. */
export interface CaptureTipInput {
  chance: number
  /** Effet d'un doublon, ou null pour une espèce nouvelle. */
  duplicate: DuplicateOutcome | null
  balls: number
  labels: CaptureTipLabels
}

const STAR = '<svg class="ct-ri" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 .8l1.5 3.3 3.6.4-2.7 2.4.8 3.5L6 8.6 2.8 10.4l.8-3.5L.9 4.5l3.6-.4z" fill="currentColor"/></svg>'
const DOWN = '<svg class="ct-ri" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 10.5L1.5 5h3V1.5h3V5h3z" fill="currentColor"/></svg>'
const UP = '<svg class="ct-ri" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.5L10.5 7h-3v3.5h-3V7h-3z" fill="currentColor"/></svg>'
const BALL = '<svg class="ct-ri" viewBox="0 0 100 100" aria-hidden="true"><polygon points="50,8 90,29 50,50 10,29" fill="currentColor"/><polygon points="10,29 50,50 50,94 10,72" fill="currentColor" opacity=".6"/><polygon points="90,29 50,50 50,94 90,72" fill="currentColor" opacity=".8"/></svg>'
const LOCK = '<svg class="ct-lock" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 7V5a4 4 0 118 0v2h1v8H3V7zm2 0h4V5a2 2 0 10-4 0z" fill="currentColor"/></svg>'

/** Échappe le texte injecté dans l'infobulle (les libellés viennent de l'i18n). */
function esc(text: string): string {
  return text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
}

/**
 * Tuile condensée : probabilité en grand, gain de rareté (ambre), niveau perdu
 * (rouge) et stock de balls (bleu). Aucune phrase. Un doublon gagne de la rareté
 * et fait perdre autant de niveaux ; une espèce nouvelle n'a ni l'un ni l'autre.
 */
export function buildCaptureTip(input: CaptureTipInput): string {
  const { labels: l } = input
  const d = input.duplicate
  let rarity = `${STAR}${esc(l.fresh)}`
  let rarityNil = false
  let level = '—'
  let levelNil = true
  let levelUp = false
  if (d?.kind === 'rarity') {
    rarity = `${STAR}+${d.gain}`
    if (d.levelDelta > 0) {
      level = `${UP}+${d.levelDelta}`
      levelNil = false
      levelUp = true
    }
    else if (d.levelDelta < 0) {
      level = `${DOWN}−${-d.levelDelta}`
      levelNil = false
    }
    else {
      level = '='
    }
  }
  else if (d?.kind === 'shiny') {
    rarity = `${STAR}${esc(l.shiny)}`
  }
  else if (d?.kind === 'max') {
    rarity = esc(l.max)
    rarityNil = true
  }
  const chance = formatChance(input.chance).replace(/\xA0%/, '<i>%</i>')
  return `<div class="ct"><div class="ct-main"><b>${chance}</b><small>${esc(l.capture)}</small></div>`
    + `<div class="ct-two"><div class="ct-r${rarityNil ? ' nil' : ''}"><b>${rarity}</b><small>${esc(l.rarity)}</small></div>`
    + `<div class="ct-l${levelNil ? ' nil' : ''}${levelUp ? ' up' : ''}"><b>${level}</b><small>${esc(l.level)}</small></div></div>`
    + `<div class="ct-b">${BALL}× ${formatCompact(input.balls)}</div></div>`
}

/** Variante verrouillée (badge, plus de ball, balle trop faible…) : un cadenas et quelques mots. */
export function buildCaptureLockTip(text: string): string {
  return `<div class="ct ct-locked">${LOCK}<span>${esc(text)}</span></div>`
}
