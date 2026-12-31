import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useQuests } from '~/composables/useQuests'
import { useAchievementsStore } from '~/stores/achievements'
import { useAppeauStore } from '~/stores/appeau'

describe('suivi des quêtes à quantité', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('compte les combats d’une épreuve d’appeau, même sans visite à la Palombière', async () => {
    const appeau = useAppeauStore()
    const achievements = useAchievementsStore()
    // Troisième épreuve du premier appeau : trente combats.
    appeau.step = 2
    await nextTick()
    await nextTick()
    achievements.counters.wins += 7
    const quests = useQuests()

    expect(quests.stepProgress('series:appeaux:3')).toMatchObject({ value: 7, min: 30 })
    // Les autres épreuves ne montrent rien.
    expect(quests.stepProgress('series:appeaux:4')).toBeNull()
  })

  it('compte les espèces de la quête principale', () => {
    const quests = useQuests()

    expect(quests.stepProgress('fulldex')).toMatchObject({ value: 0 })
    expect(quests.stepProgress('lab')?.min).toBeGreaterThan(100)
  })
})
