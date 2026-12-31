import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useAchievementsStore } from '~/stores/achievements'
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

  it('compte les astéroïdes détruits jusqu’à 50', async () => {
    const appeau = await lourdauds()
    useLaboratoryStore().recordAsteroids(40)

    expect(appeau.goal?.need).toBe(50)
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

describe('épreuve allégée en cours de partie', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('valide tout de suite une capture déjà assez avancée', async () => {
    const stats = useAchievementsStore()
    useAnomalyStore().active = true
    const appeau = useAppeauStore()
    // Sauvegarde d'avant : troisième épreuve des Relous, 35 captures sur 200.
    stats.counters.captures = 135
    appeau.$patch({
      tier: 6,
      step: 2,
      baseline: 100,
      baselineFor: 'captures',
    })
    await nextTick()
    await nextTick()

    expect(appeau.step).toBe(3)
  })
})

describe('épreuve des attaques surprises', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('cumule les victoires et valide à la troisième', async () => {
    useAnomalyStore().active = true
    const appeau = useAppeauStore()
    appeau.tier = 9
    await nextTick()
    await nextTick()
    for (let n = 1; n <= 2; n++) appeau.noteAmbush()

    expect(appeau.goal?.value).toBe(2)
    appeau.noteAmbush()
    await nextTick()
    expect(appeau.step).toBe(1)
  })
})
