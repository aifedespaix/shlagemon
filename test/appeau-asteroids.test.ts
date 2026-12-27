import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useAnomalyStore } from '~/stores/anomaly'
import { useAppeauStore } from '~/stores/appeau'
import { useLaboratoryStore } from '~/stores/laboratory'

/** La suite des Lourdauds (niveaux 101 à 120) s'ouvre sur les astéroïdes. */
async function lourdauds() {
  useAnomalyStore().active = true
  const appeau = useAppeauStore()
  appeau.tier = 5
  await nextTick()
  await nextTick()
  return appeau
}

describe('épreuve des astéroïdes', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('compte les astéroïdes détruits jusqu’à 150', async () => {
    const appeau = await lourdauds()
    useLaboratoryStore().recordAsteroids(40)

    expect(appeau.goal?.need).toBe(150)
    expect(appeau.goal?.value).toBe(40)
  })

  it('repart de zéro quand une ancienne épreuve comptait les vagues', async () => {
    useLaboratoryStore().recordAsteroids(12)
    // Une sauvegarde d'avant : un relevé de 3 vagues, sans compteur noté.
    useAnomalyStore().active = true
    const appeau = useAppeauStore()
    appeau.tier = 5
    appeau.baseline = 3
    await nextTick()
    await nextTick()

    expect(appeau.baseline).toBe(12)
    expect(appeau.goal?.value).toBe(0)
  })
})
