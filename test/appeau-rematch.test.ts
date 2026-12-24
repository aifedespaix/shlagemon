import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { appeaux } from '~/data/appeaux'
import { notifyAchievement, useAchievementsStore } from '~/stores/achievements'
import { useAppeauStore } from '~/stores/appeau'

async function goalOf(tier: number, counter: string) {
  const appeau = useAppeauStore()
  appeau.tier = tier
  appeau.step = appeaux[tier].steps.findIndex(s => s.counter === counter)
  appeau.baseline = null
  await nextTick()
  await nextTick()
  return appeau
}

describe('épreuves de rois avec tous les rois vaincus', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('compte une revanche comme une victoire', async () => {
    useAchievementsStore()
    const appeau = await goalOf(0, 'kings')
    notifyAchievement({ type: 'tally', key: 'kingrematch' })
    await nextTick()

    // L'épreuve d'un seul roi est réussie : la suivante commence.
    expect(appeau.step).toBeGreaterThan(appeaux[0].steps.findIndex(s => s.counter === 'kings'))
  })
})
