import type { DifficultyLevel } from '~/utils/battleDifficulty'

/** Textes de l'infobulle du niveau (déjà traduits). */
export interface LevelSealTipInput {
  /** « Niveau 12 » */
  title: string
  /** Rareté du Shlagémon, avec son libellé. */
  rarity?: { label: string, value: number }
  /** Estimation de difficulté : absente pour ton propre Shlagémon. */
  difficulty?: {
    level: DifficultyLevel
    label: string
    summary: string
    rows: { label: string, value: string }[]
  }
}

function esc(text: string): string {
  return text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
}

/** Palier de rareté : miroir de shlagemon/Rarity.vue (classe `r1`..`r6` stylée dans scene-theme.css). */
export function rarityTier(r: number): 1 | 2 | 3 | 4 | 5 | 6 {
  if (r < 10)
    return 1
  if (r < 50)
    return 2
  if (r < 75)
    return 3
  if (r < 90)
    return 4
  if (r <= 100)
    return 5
  return 6
}

/**
 * Infobulle du niveau : bandeau « Niveau N » coloré selon la difficulté (vert facile →
 * rouge mortel), phrase de conseil, puis lignes chiffrées. La rareté est une pastille
 * à la couleur de son palier. Les niveaux de ton propre Shlagémon n'ont ni bandeau coloré
 * ni estimation.
 */
export function buildLevelSealTip(input: LevelSealTipInput): string {
  const d = input.difficulty
  const head = `<div class="ob-h lv ${d
    ? `d-${d.level}`
    : 'own'}"><span>${esc(input.title)}</span>${d
    ? `<em>${esc(d.label)}</em>`
    : ''}</div>`
  const parts = [head]
  if (d)
    parts.push(`<p class="ob-hint">${esc(d.summary)}</p>`)
  const rows: string[] = []
  if (input.rarity) {
    rows.push(`<div class="ob-row"><small>${esc(input.rarity.label)}</small><span class="ob-vals"><b class="rar r${rarityTier(input.rarity.value)}">${input.rarity.value}</b></span></div>`)
  }
  for (const r of d?.rows ?? [])
    rows.push(`<div class="ob-row"><small>${esc(r.label)}</small><span class="ob-vals"><b>${esc(r.value)}</b></span></div>`)
  if (rows.length)
    parts.push(`<div class="ob-rows">${rows.join('')}</div>`)
  return `<div class="ob ob-lv">${parts.join('')}</div>`
}
