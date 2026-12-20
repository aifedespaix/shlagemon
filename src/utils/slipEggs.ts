/**
 * Ordre dans lequel on prend les œufs d'un rachat ou d'un paiement : les types
 * les plus nombreux d'abord, les œufs psy en dernier (ils mènent au Wem).
 */
export function eggTakeOrder(counts: Readonly<Record<string, number>>): string[] {
  return Object.keys(counts)
    .filter(id => (counts[id] ?? 0) > 0)
    .sort((a, b) => {
      const psy = Number(a === 'oeuf-psy') - Number(b === 'oeuf-psy')
      return psy || (counts[b] - counts[a]) || a.localeCompare(b)
    })
}
