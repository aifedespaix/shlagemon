import { occupations } from '~/data/villageOccupation'
import { liberationFactor } from '~/utils/liberation'

/** Ce que l'anomalie, puis le raid, font au village où l'on se trouve. */
export function useVillageOccupation() {
  const zone = useZoneStore()
  const anomaly = useAnomalyStore()
  const villageF = useVillageFStore()

  const here = computed(() => anomaly.active
    ? occupations[zone.current.id as keyof typeof occupations]
    : undefined)
  const occupation = computed(() => here.value && !villageF.raid[here.value.mission]
    ? here.value
    : undefined)
  const freed = computed(() => !!here.value && !!villageF.raid[here.value.mission])

  /** Le prix en boutique : un village libéré fait une remise sur les Shlagidolars. */
  function priceOf(item: { price?: number, currency?: string }) {
    const price = item.price ?? 0
    // La remise ne vaut que dans la boutique du village qui l'offre.
    if (!freed.value || here.value!.reward !== 'shop' || (item.currency && item.currency !== 'shlagidolar'))
      return price
    return Math.ceil(price * liberationFactor('shop'))
  }

  const discounted = computed(() => freed.value && here.value!.reward === 'shop')

  return {
    occupation,
    freed,
    discounted,
    priceOf,
  }
}
