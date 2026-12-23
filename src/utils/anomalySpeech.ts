/** Souffle après un signe, en nombre de lettres. */
const PAUSES: Record<string, number> = {
  ',': 4,
  '.': 8,
  '!': 7,
  '?': 7,
  '…': 9,
}

/**
 * Instant (en secondes) où chaque caractère de `text` est prononcé, pour un
 * total de `seconds` : l'image et la voix partagent ce calcul, donc chaque
 * lettre tombe sur son bruit, et la phrase respire à la ponctuation.
 */
export function speechTimes(text: string, seconds: number): number[] {
  const weights = [...text].map(char => 1 + (PAUSES[char] ?? 0))
  const total = weights.reduce((sum, w) => sum + w, 0)
  let elapsed = 0
  return weights.map((w) => {
    const start = elapsed / total * seconds
    elapsed += w
    return start
  })
}
