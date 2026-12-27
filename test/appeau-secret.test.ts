import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { APPEAUX_BEFORE_ANOMALY } from '~/data/appeaux'
import { useAnomalyStore } from '~/stores/anomaly'
import { useAppeauStore } from '~/stores/appeau'

describe('appeaux de l’anomalie', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('n’existent pas avant elle', () => {
    const appeau = useAppeauStore()
    appeau.tier = APPEAUX_BEFORE_ANOMALY

    expect(appeau.total).toBe(APPEAUX_BEFORE_ANOMALY)
    expect(appeau.current).toBeNull()
    expect(appeau.goal).toBeNull()
  })

  it('reprennent où on en était une fois qu’elle a frappé', () => {
    const appeau = useAppeauStore()
    appeau.tier = APPEAUX_BEFORE_ANOMALY
    useAnomalyStore().active = true

    expect(appeau.total).toBe(10)
    expect(appeau.current?.id).toBe('lourdauds')
  })
})
