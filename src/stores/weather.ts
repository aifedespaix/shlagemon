import type { TypeName } from '~/type'
import { defineStore } from 'pinia'
import { boostedTypesAt, isNightAt, weatherAt } from '~/utils/weather'

/**
 * La météo et l'heure du monde. Rien n'est sauvegardé : tout se déduit de
 * l'horloge. Elles s'arrêtent quand l'anomalie commence.
 */
export const useWeatherStore = defineStore('weather', () => {
  const anomaly = useAnomalyStore()
  const now = ref(Date.now())
  useIntervalFn(() => (now.value = Date.now()), 15_000)

  const active = computed(() => !anomaly.active)
  const id = computed(() => weatherAt(now.value))
  const night = computed(() => isNightAt(now.value))
  const boosted = computed<TypeName[]>(() => active.value
    ? boostedTypesAt(now.value)
    : [])
  /** La fenêtre qui explique la météo. */
  const detailsOpen = ref(false)

  function boosts(type: TypeName): boolean {
    return boosted.value.includes(type)
  }

  return {
    now,
    active,
    id,
    night,
    boosted,
    boosts,
    detailsOpen,
  }
})
