/**
 * Répliques des adversaires du casino. Les textes vivent dans `lines.i18n.yml`
 * (`utils.casino.lines.<personnage>.<jeu>.<catégorie>.<n>`) ; ce module sait seulement
 * combien il y en a et en tire une, sans répéter la précédente.
 */
export type PokerLineKind = 'raise' | 'call' | 'check' | 'fold' | 'allin' | 'win' | 'lose' | 'tell'
export type TarotLineKind = 'pass' | 'take' | 'win' | 'lose'

export const LINE_COUNTS = {
  poker: {
    raise: 3,
    call: 3,
    check: 2,
    fold: 3,
    allin: 2,
    win: 3,
    lose: 3,
    tell: 2,
  },
  tarot: { pass: 2, take: 2, win: 1, lose: 1 },
} as const

export type LineScope = keyof typeof LINE_COUNTS

/** `donald-trompe` → `donaldTrompe` (clé i18n sans tiret). */
export function lineCharKey(id: string): string {
  const [first, ...rest] = id.split('-')
  return first + rest.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join('')
}

export function lineKey(id: string, scope: LineScope, kind: string, n: number): string {
  return `utils.casino.lines.${lineCharKey(id)}.${scope}.${kind}.${n}`
}

const memory = new Map<string, number>()

/** Numéro de réplique à jouer : au hasard, différent de la dernière tirée pour cette catégorie. */
export function pickLineIndex(id: string, scope: LineScope, kind: string, rng: () => number = Math.random): number {
  const count = (LINE_COUNTS[scope] as Record<string, number>)[kind] ?? 1
  const k = `${id}/${scope}/${kind}`
  let n = 1 + Math.floor(rng() * count)
  if (count > 1 && n === memory.get(k))
    n = (n % count) + 1
  memory.set(k, n)
  return n
}
