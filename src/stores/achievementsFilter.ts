import type { AchievementCategory } from '~/utils/achievementMeta'
import { defineStore } from 'pinia'

export type AchievementSort = 'difficulty' | 'name' | 'date' | 'progress'

export type AchievementFilterStatus = 'claim' | 'unlocked' | 'locked' | 'all'

export const useAchievementsFilterStore = defineStore('achievementsFilter', () => {
  const search = ref('')
  const status = ref<AchievementFilterStatus>('all')
  const sortBy = ref<AchievementSort>('difficulty')
  const sortAsc = ref(true)
  /** Catégories gardées (vide = toutes). */
  const categories = ref<AchievementCategory[]>([])
  /** Paliers gardés, 1 (bronze) à 4 (platine) (vide = tous). */
  const tiers = ref<number[]>([])

  const ascendingSorts: AchievementSort[] = ['difficulty', 'name']
  const { setHydrating } = useSortDirectionDefault(sortBy, sortAsc, ascendingSorts)

  function toggleCategory(c: AchievementCategory) {
    categories.value = categories.value.includes(c)
      ? categories.value.filter(x => x !== c)
      : [...categories.value, c]
  }

  function toggleTier(n: number) {
    tiers.value = tiers.value.includes(n)
      ? tiers.value.filter(x => x !== n)
      : [...tiers.value, n]
  }

  function reset() {
    search.value = ''
    status.value = 'all'
    sortBy.value = 'difficulty'
    sortAsc.value = true
    categories.value = []
    tiers.value = []
  }

  return {
    search,
    status,
    sortBy,
    sortAsc,
    categories,
    tiers,
    toggleCategory,
    toggleTier,
    reset,
    setHydrating,
  }
}, {
  persist: sortDirectionPersistHooks,
})
