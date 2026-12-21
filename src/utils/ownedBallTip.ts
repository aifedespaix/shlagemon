/** Textes courts de l'infobulle de possession (déjà traduits). */
export interface OwnedBallTipLabels {
  owned: string
  /** « Déjà capturé ×3 » */
  ownedCount: string
  notOwned: string
  notOwnedHint: string
  mine: string
  afterCapture: string
  rarity: string
  rarityMax: string
  level: string
  shiny: string
  notShiny: string
}

/** Données de l'infobulle de possession. */
export interface OwnedBallTipInput {
  owned: boolean
  shiny: boolean
  rarity: number
  level?: number
  count?: number
  after?: { rarity: number, level: number }
  labels: OwnedBallTipLabels
}

const TICK = '<svg class="ob-i" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.5l2.5 2.5L10 3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const PLUS = '<svg class="ob-i" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2v8M2 6h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
const STAR = '<svg class="ob-i" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 .8l1.5 3.3 3.6.4-2.7 2.4.8 3.5L6 8.6 2.8 10.4l.8-3.5L.9 4.5l3.6-.4z" fill="currentColor"/></svg>'

function esc(text: string): string {
  return text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
}

/** Une ligne de comparaison : valeur actuelle, puis valeur après capture colorée selon le sens. */
function row(label: string, now: number, after: number | undefined): string {
  let end = ''
  if (after !== undefined && typeof now === 'number' && after !== now) {
    // Une hausse est un gain (vert), une baisse une perte (rouge), pour la rareté comme pour le niveau.
    const good = after > now
    const diff = after - now
    end = `<span class="ob-arrow">→</span><b class="${good ? 'gain' : 'loss'}">${after}</b>`
      + `<em class="${good ? 'gain' : 'loss'}">${diff > 0
        ? '+'
        : '−'}${Math.abs(diff)}</em>`
  }
  return `<div class="ob-row"><small>${esc(label)}</small><span class="ob-vals"><b>${now}</b>${end}</span></div>`
}

/**
 * Infobulle de possession : bandeau de statut (vert = nouveauté, bleu = déjà capturé),
 * puce shiny, puis rareté et niveau de l'exemplaire du joueur. Si la capture a un effet,
 * chaque ligne montre « avant → après » avec le delta (vert = gain, rouge = perte).
 */
export function buildOwnedBallTip(input: OwnedBallTipInput): string {
  const l = input.labels
  if (!input.owned) {
    return `<div class="ob"><div class="ob-h new">${PLUS}<span>${esc(l.notOwned)}</span></div>`
      + `<p class="ob-hint">${esc(l.notOwnedHint)}</p></div>`
  }
  const maxed = input.rarity >= 100
  const status = input.count && input.count > 1
    ? l.ownedCount
    : l.owned
  const shiny = input.shiny
    ? `<span class="ob-chip shiny">${STAR}${esc(l.shiny)}</span>`
    : ''
  const showAfter = !!input.after
  const rows: string[] = []
  rows.push(maxed
    ? `<div class="ob-row"><small>${esc(l.rarity)}</small><span class="ob-vals"><b class="max">${STAR}${input.rarity}</b><em>${esc(l.rarityMax)}</em></span></div>`
    : row(l.rarity, input.rarity, input.after?.rarity))
  // Avec un effet de capture, seul ce qui change est listé ; sinon, l'état de l'exemplaire.
  if (input.level !== undefined && (!input.after || input.after.level !== input.level))
    rows.push(row(l.level, input.level, input.after?.level))
  const sub = showAfter
    ? `<div class="ob-sub">${esc(l.afterCapture)}</div>`
    : `<div class="ob-sub">${esc(l.mine)}</div>`
  return `<div class="ob"><div class="ob-h own">${TICK}<span>${esc(status)}</span>${shiny}</div>`
    + `${sub}<div class="ob-rows">${rows.join('')}</div></div>`
}
