import type { AppeauCounter } from '~/data/appeaux'
import { defineStore } from 'pinia'
import { APPEAU_PASSWORDS, appeaux, GRAND_APPEAU } from '~/data/appeaux'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { appeauRange } from '~/utils/appeaux'
import { openAction } from '~/utils/notificationActions'

/** Objet du sac qui ouvre l'étui. */
export const APPEAU_CASE_ID = 'appeau-case'

export const useAppeauStore = defineStore('appeau', () => {
  const anomaly = useAnomalyStore()

  /** Willy a été rencontré : la première quête court. */
  const met = ref(false)
  /** Nombre d'appeaux gagnés (0 à 10). Au dixième, le Grand Appeau suit. */
  const tier = ref(0)
  /** Compteurs relevés au début de la quête en cours. */
  const baseline = ref<Partial<Record<AppeauCounter, number>> | null>(null)
  /** Appeau qui sonne : 0 à 9, `GRAND_APPEAU`, ou aucun. */
  const active = ref<number | null>(null)
  const grandLevel = ref(100)
  const passwordsFound = ref(0)
  const contestsWon = ref(0)
  const ambushStreak = ref(0)

  const current = computed(() => appeaux[tier.value] ?? null)
  const hasGrand = computed(() => tier.value >= appeaux.length)
  /** La quête en cours peut se jouer (les dernières attendent l'anomalie). */
  const available = computed(() => !!current.value && (!current.value.anomaly || anomaly.active))

  /** Un appeau n'appelle jamais au-delà de la plus haute zone ouverte (tout est permis pendant l'anomalie). */
  const levelCap = computed(() => anomaly.active
    ? anomaly.maxLevel
    : useWildLevelStore().highestWildLevel)

  const range = computed(() => appeauRange(active.value, grandLevel.value, levelCap.value))

  function counter(key: AppeauCounter): number {
    switch (key) {
      case 'morpion': return useMiniGameStore().winsByZone['village-boule'] ?? 0
      case 'battleship': return useMiniGameStore().winsByZone['village-paume'] ?? 0
      case 'password': return passwordsFound.value
      case 'contest': return contestsWon.value
      case 'waves': return useLaboratoryStore().wavesWon
      case 'troc': return useStatsStore().slip.trades
      case 'ambush': return ambushStreak.value
      default: return useAchievementsStore().counters.tallies[key] ?? 0
    }
  }

  /** Avancement de la quête en cours, objectif par objectif. */
  const goals = computed(() => (current.value?.goals ?? []).map(goal => ({
    ...goal,
    value: baseline.value
      ? Math.min(goal.need, Math.max(0, counter(goal.counter) - (baseline.value[goal.counter] ?? 0)))
      : 0,
  })))

  function begin() {
    if (!met.value || baseline.value || !current.value || !available.value)
      return
    ambushStreak.value = 0
    baseline.value = Object.fromEntries(current.value.goals.map(g => [
      g.counter,
      // La série d'embuscades repart de zéro : elle se lit telle quelle.
      g.counter === 'ambush'
        ? 0
        : counter(g.counter),
    ]))
  }

  function grant() {
    const won = current.value
    if (!won || !baseline.value || !goals.value.every(g => g.value >= g.need))
      return
    tier.value += 1
    baseline.value = null
    const inventory = useInventoryStore()
    if (!inventory.items[APPEAU_CASE_ID])
      inventory.add(APPEAU_CASE_ID)
    const { t } = i18n.global
    toast.success(t('stores.appeau.won', {
      name: t(`data.appeaux.${won.id}.name`),
    }), {
      category: 'achievement',
      level: 1,
      action: openAction('inventory'),
    })
    if (hasGrand.value)
      toast.success(t('stores.appeau.grand'), { category: 'achievement', level: 0, pop: true })
    begin()
  }

  watch(() => [
    met.value,
    tier.value,
    available.value,
    baseline.value,
  ], begin, { flush: 'post' })
  watch(goals, grant, { flush: 'post' })

  function meet() {
    met.value = true
    begin()
  }

  function canUse(index: number): boolean {
    if (index === GRAND_APPEAU)
      return hasGrand.value
    return index >= 0 && index < tier.value && appeaux[index].min <= levelCap.value
  }

  function use(index: number | null) {
    if (index === null || canUse(index))
      active.value = index
  }

  function setGrandLevel(level: number) {
    if (Number.isFinite(level))
      grandLevel.value = Math.min(levelCap.value, Math.max(1, Math.round(level)))
  }

  /** Niveau de zone qui sert à payer une victoire : jamais au-dessus de l'appeau. */
  function rewardZoneLevel(zoneMax: number): number {
    return range.value
      ? Math.min(zoneMax, range.value.max)
      : zoneMax
  }

  /** Le mot de passe de l'énigme du PC ; `false` s'il est faux. */
  function tryPassword(word: string): boolean {
    if (!APPEAU_PASSWORDS.includes(word.trim().toLowerCase()))
      return false
    passwordsFound.value += 1
    return true
  }

  function winContest() {
    contestsWon.value += 1
  }

  /** Une attaque surprise repoussée allonge la série, une fuite ou une défaite la casse. */
  function noteAmbush(won: boolean) {
    ambushStreak.value = won
      ? ambushStreak.value + 1
      : 0
  }

  function reset() {
    met.value = false
    tier.value = 0
    baseline.value = null
    active.value = null
    grandLevel.value = 100
    passwordsFound.value = 0
    contestsWon.value = 0
    ambushStreak.value = 0
  }

  return {
    met,
    tier,
    baseline,
    active,
    grandLevel,
    passwordsFound,
    contestsWon,
    ambushStreak,
    current,
    hasGrand,
    available,
    levelCap,
    range,
    goals,
    meet,
    canUse,
    use,
    setGrandLevel,
    rewardZoneLevel,
    tryPassword,
    winContest,
    noteAmbush,
    reset,
  }
}, {
  persist: true,
})
