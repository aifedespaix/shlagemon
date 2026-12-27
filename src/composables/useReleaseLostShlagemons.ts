/**
 * Libère les Shlagémons restés « occupés » alors qu'aucune activité ne les
 * retient (ex. sauvegarde importée sans le dojo ou le canapé) : sans cela ils
 * seraient perdus pour toujours. Instancier ces stores relit leur sauvegarde et
 * relance leurs horloges : le canapé avance sans qu'on ait à passer chez Caillou.
 */
export function useReleaseLostShlagemons(): void {
  const dex = useShlagedexStore()
  const couch = useCouchStore()
  const dojo = useDojoStore()
  const breeding = useBreedingStore()
  const expeditions = useLaboratoryExpeditionStore()
  couch.tick()
  const kept = new Set<string>([
    ...couch.seats.map(s => s.monId),
    ...Object.keys(dojo.byMonId),
    ...Object.values(breeding.byType).flatMap(job => job
      ? [job.monId]
      : []),
    ...expeditions.expeditions.flatMap(e => e.monIds),
  ])
  for (const mon of dex.shlagemons) {
    if (mon.busy && !mon.resting && !kept.has(mon.id))
      dex.setBusy(mon.id, false)
  }
}
