import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { parse } from 'yaml'
import fr from '../locales/fr.yml?raw'
import { notifyAchievement, useAchievementsStore } from '../src/stores/achievements'
import { usePcFilesStore } from '../src/stores/pcFiles'
import { achievementMeta } from '../src/utils/achievementMeta'
import { featureSeries } from '../src/utils/featureAchievements'
import { featureAchievementValues } from '../src/utils/featureAchievementValues'

describe('village and PC achievements', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('every series has a tracked value, a meta and texts', () => {
    const values = featureAchievementValues({})
    const texts = (parse(fr) as any).stores.achievements.feature
    for (const s of featureSeries) {
      expect(values[s.key], s.key).toBeTypeOf('function')
      expect(s.difficulties).toHaveLength(s.thresholds.length)
      for (const n of s.thresholds) {
        expect(achievementMeta(`${s.key}-${n}`)?.category).toBe(s.category)
        expect(texts[s.key]?.[n]?.t, `${s.key}-${n}`).toBeTruthy()
      }
    }
  })

  it('unlocks from counted actions and from saved state', async () => {
    const achievements = useAchievementsStore()
    await notifyAchievement({ type: 'tally', key: 'hatch' })
    usePcFilesStore().createText('documents', 'a.txt', 'x')
    await nextTick()
    await nextTick()
    const ids = achievements.unlockedList.map(a => a.id)
    expect(ids).toContain('hatch-1')
    expect(ids).toContain('note-1')
    expect(achievements.getProgress('hatch-10')).toEqual({ value: 1, max: 10 })
  })

  it('counts a rest only when the Shlagémon arrived tired and leaves rested', async () => {
    const achievements = useAchievementsStore()
    await notifyAchievement({ type: 'rest-end', id: 'a', rested: true })
    await notifyAchievement({ type: 'rest-start', id: 'a' })
    await notifyAchievement({ type: 'rest-end', id: 'a', rested: true })
    expect(achievements.counters.tallies.rest).toBe(1)
  })

  it('hides secrets until they are earned', async () => {
    const achievements = useAchievementsStore()
    const has = (id: string) => achievements.list.some(a => a.id === id)
    expect(has('splotsub-1')).toBe(false)
    expect(has('slip-1')).toBe(false)
    await notifyAchievement({ type: 'tally', key: 'etrcloss' })
    await nextTick()
    expect(has('etrcloss-1')).toBe(true)
  })
})
