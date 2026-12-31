import type { AppeauCounter } from '~/data/appeaux'
import { defineStore } from 'pinia'
import { APPEAU_PASSWORDS, appeaux, APPEAUX_BEFORE_ANOMALY, maxCharges, SPACE_APPEAU, WINS_PER_CHARGE } from '~/data/appeaux'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { appeauRange } from '~/utils/appeaux'
import { openAction } from '~/utils/notificationActions'

/** Objet du sac qui ouvre l'étui. */
export const APPEAU_CASE_ID = 'appeau-case'

/** Places (appeau.épreuve, dès 0) dont l'épreuve a changé quand elles ont été rangées par village. */
const MOVED_STEPS = new Set([
  '1.1',
  '1.3',
  '2.1',
  '2.2',
  '2.3',
  '3.2',
  '3.3',
  '3.4',
  '4.1',
  '4.3',
  '5.2',
  '7.3',
  '8.3',
  '8.4',
])

export const useAppeauStore = defineStore('appeau', () => {
  const anomaly = useAnomalyStore()

  /** Zemmerde a été rencontré : la première épreuve court. */
  const met = ref(false)
  /** Nombre d'appeaux gagnés (0 à 10). Au dixième, celui de l'espace suit. */
  const tier = ref(0)
  /** Épreuve en cours dans la suite de l'appeau. */
  const step = ref(0)
  /** Compteur relevé au début de l'épreuve. */
  const baseline = ref<number | null>(null)
  /** Compteur que ce relevé mesure. */
  const baselineFor = ref<AppeauCounter | null>(null)
  /** Appeau sorti de l'étui : 0 à 9, `SPACE_APPEAU`, ou aucun. */
  const active = ref<number | null>(null)
  /** File d'attente : les appeaux qui prennent le relais, dans l'ordre choisi (sans l'actif ni doublon). */
  const queue = ref<number[]>([])
  const grandLevel = ref(100)
  /** Charges restantes, une case par appeau (celui de l'espace en dernier). */
  const charges = ref<number[]>(Array.from({ length: SPACE_APPEAU + 1 }, (_, i) => maxCharges(i)))
  const winsSinceCharge = ref(0)
  /** Change à chaque geste du joueur sur l'étui : le combat rappelle alors un adversaire. */
  const calls = ref(0)
  const passwordsFound = ref(0)
  const contestsWon = ref(0)
  const ambushStreak = ref(0)
  const duelsWon = ref(0)

  /** Combien d'appeaux le joueur connaît : cinq avant l'anomalie. */
  const total = computed(() => anomaly.active || tier.value > APPEAUX_BEFORE_ANOMALY
    ? appeaux.length
    : APPEAUX_BEFORE_ANOMALY)
  const current = computed(() => tier.value < total.value
    ? appeaux[tier.value] ?? null
    : null)
  const currentStep = computed(() => current.value?.steps[step.value] ?? null)
  const hasGrand = computed(() => tier.value >= appeaux.length)

  /** Un appeau n'appelle jamais au-delà de la plus haute zone ouverte (tout est permis pendant l'anomalie). */
  const levelCap = computed(() => anomaly.active
    ? anomaly.maxLevel
    : useWildLevelStore().highestWildLevel)

  /** La suite d'un appeau s'ouvre quand sa tranche de niveaux est atteinte. */
  const available = computed(() => !!current.value && current.value.min <= levelCap.value)

  const range = computed(() => active.value === null || !charges.value[active.value]
    ? null
    : appeauRange(active.value, grandLevel.value, levelCap.value))

  function counter(key: AppeauCounter): number {
    const miniGame = () => useMiniGameStore().winsByZone
    const pcWins = () => usePcGamesStore().wins
    const achieved = () => useAchievementsStore().counters
    switch (key) {
      case 'morpion': return miniGame()['village-boule'] ?? 0
      case 'navale': return miniGame()['village-paume'] ?? 0
      case 'taquin': return miniGame()['village-caca-boudin'] ?? 0
      case 'connect4': return miniGame()['village-cassos-land'] ?? 0
      case 'mind': return miniGame()['village-clitoland'] ?? 0
      case 'pairs': return miniGame()['village-giga-schlag'] ?? 0
      case 'mines': case 'chess': case 'sudoku': case 'picross': case 'sokoban': return pcWins()[key] ?? 0
      case 'wins': return achieved().wins
      // Les revanches comptent : sinon, tous les rois vaincus, l'épreuve bloquait.
      case 'kings': return achieved().kings + (achieved().tallies.kingrematch ?? 0)
      case 'captures': return achieved().captures
      case 'shiny': return achieved().shiny
      case 'barRounds': return achieved().barRounds
      // Toute victoire d'arène pendant l'anomalie, pas seulement le Défi 200/200.
      case 'arenaAnomaly': return achieved().arenaAnomalyWins + (achieved().tallies.anomalyarena ?? 0)
      case 'challenge': return Object.values(useZoneProgressStore().challengeCleared).reduce((sum, n) => sum + n, 0)
        + (achieved().tallies.challengerematch ?? 0)
      case 'donate': return useEmmosuceStore().donatedItems
      case 'implant': return useFactoryStore().totalLevels
      case 'asteroids': return useLaboratoryStore().asteroidsDestroyed
      case 'troc': return useStatsStore().slip.trades
      case 'password': return passwordsFound.value
      case 'contest': return contestsWon.value
      case 'ambush': return ambushStreak.value
      case 'duel': return duelsWon.value
      default: return achieved().tallies[key] ?? 0
    }
  }

  /** Avancement de l'épreuve en cours. */
  const goal = computed(() => {
    const now = currentStep.value
    if (!now)
      return null
    const value = baseline.value === null
      ? 0
      : counter(now.counter) - baseline.value
    return {
      ...now,
      value: Math.min(now.need, Math.max(0, value)),
    }
  })

  function begin() {
    if (!currentStep.value || !available.value)
      return
    const key = currentStep.value.counter
    // Une épreuve en cours qui a changé de compteur (épreuves déplacées, vagues
    // devenues des astéroïdes) repart de zéro au lieu de traîner l'ancien relevé.
    if (baseline.value !== null) {
      if (baselineFor.value === key)
        return
      // Vieille sauvegarde : le relevé vaut toujours si l'épreuve n'a pas bougé.
      if (baselineFor.value === null && key !== 'asteroids' && !MOVED_STEPS.has(`${tier.value}.${step.value}`)) {
        baselineFor.value = key
        return
      }
    }
    ambushStreak.value = 0
    baseline.value = counter(key)
    baselineFor.value = key
  }

  function grant() {
    const won = current.value
    if (!won || !goal.value || baseline.value === null || goal.value.value < goal.value.need)
      return
    baseline.value = null
    if (step.value + 1 < won.steps.length) {
      step.value += 1
    }
    else {
      step.value = 0
      tier.value += 1
      reward(won.id, tier.value - 1)
    }
    begin()
  }

  function reward(id: string, index: number) {
    charges.value[index] = maxCharges(index)
    const inventory = useInventoryStore()
    if (!inventory.items[APPEAU_CASE_ID])
      inventory.add(APPEAU_CASE_ID)
    const { t } = i18n.global
    toast.success(t('stores.appeau.won', {
      name: t(`data.appeaux.${id}.name`),
    }), {
      category: 'achievement',
      level: 1,
      action: openAction('inventory'),
    })
    if (hasGrand.value)
      toast.success(t('stores.appeau.grand'), { category: 'achievement', level: 0, pop: true })
  }

  // Le journal des quêtes annonce les épreuves : elles comptent sans attendre
  // une visite à la Palombière (la sauvegarde est relue au tour suivant).
  void nextTick(begin)
  watch(() => [
    tier.value,
    step.value,
    available.value,
    baseline.value,
  ], begin, { flush: 'post' })
  watch(goal, grant, { flush: 'post' })

  function meet() {
    met.value = true
    begin()
  }

  function canUse(index: number): boolean {
    if (!charges.value[index])
      return false
    if (index === SPACE_APPEAU)
      return hasGrand.value
    return index >= 0 && index < tier.value && appeaux[index].min <= levelCap.value
  }

  /** La file telle qu'on la joue : l'appeau qui sonne, puis les suivants. */
  const lineup = computed(() => active.value === null
    ? []
    : [active.value, ...queue.value])

  /** Fait sonner un appeau ; le combat ne rappelle un adversaire que s'il change. */
  function ring(index: number | null) {
    if (active.value === index)
      return
    active.value = index
    calls.value += 1
  }

  /** Le prochain appeau jouable de la file (les autres en sortent). */
  function takeNext(): number | null {
    while (queue.value.length) {
      const [index, ...rest] = queue.value
      queue.value = rest
      if (canUse(index))
        return index
    }
    return null
  }

  /** Fait sonner cet appeau seul, ou range tout (`null`). */
  function use(index: number | null) {
    if (index !== null && !canUse(index))
      return
    queue.value = []
    ring(index)
  }

  /** Toucher un appeau : il rejoint la fin de la file, ou en sort s'il y était. */
  function toggle(index: number) {
    if (active.value === index) {
      ring(takeNext())
    }
    else if (queue.value.includes(index)) {
      queue.value = queue.value.filter(i => i !== index)
    }
    else if (canUse(index)) {
      if (active.value === null)
        ring(index)
      else
        queue.value = [...queue.value, index]
    }
  }

  /** Tous les sifflets de tranche jouables, du plus bas niveau au plus haut. */
  const chainable = computed(() => appeaux.map((_, i) => i).filter(canUse))

  function chainAll() {
    const [first, ...rest] = chainable.value
    if (first === undefined)
      return
    queue.value = rest
    ring(first)
  }

  function setGrandLevel(level: number) {
    if (!Number.isFinite(level))
      return
    const next = Math.min(levelCap.value, Math.max(1, Math.round(level)))
    if (next === grandLevel.value)
      return
    grandLevel.value = next
    calls.value += 1
  }

  /** Un sauvage vaincu ou capturé : l'appeau qui sonne s'use, sinon les autres se rechargent. */
  function wildDefeated() {
    const index = active.value
    if (index !== null && range.value) {
      charges.value[index] -= 1
      if (charges.value[index] > 0)
        return
      // Le suivant de la file prend le relais ; l'adversaire d'après sort à sa hauteur.
      const next = takeNext()
      active.value = next
      toast.info(i18n.global.t(next === null
        ? 'stores.appeau.empty'
        : 'stores.appeau.next'))
      return
    }
    if (!tier.value)
      return
    winsSinceCharge.value += 1
    if (winsSinceCharge.value < WINS_PER_CHARGE)
      return
    winsSinceCharge.value = 0
    charges.value = charges.value.map((n, i) => Math.min(maxCharges(i), n + 1))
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

  function winDuel() {
    duelsWon.value += 1
  }

  /** Une attaque surprise gagnée compte ; une défaite ou une fuite ne retire rien. */
  function noteAmbush() {
    ambushStreak.value += 1
    if (currentStep.value?.counter !== 'ambush' || !goal.value)
      return
    const { value, need } = goal.value
    toast.success(i18n.global.t('stores.appeau.ambush', { value, need }), {
      category: 'achievement',
      level: 1,
    })
  }

  function reset() {
    met.value = false
    tier.value = 0
    step.value = 0
    baseline.value = null
    baselineFor.value = null
    active.value = null
    queue.value = []
    grandLevel.value = 100
    charges.value = Array.from({ length: SPACE_APPEAU + 1 }, (_, i) => maxCharges(i))
    winsSinceCharge.value = 0
    passwordsFound.value = 0
    contestsWon.value = 0
    ambushStreak.value = 0
    duelsWon.value = 0
  }

  return {
    met,
    tier,
    step,
    baseline,
    baselineFor,
    active,
    queue,
    lineup,
    chainable,
    grandLevel,
    charges,
    winsSinceCharge,
    calls,
    total,
    passwordsFound,
    contestsWon,
    ambushStreak,
    duelsWon,
    current,
    currentStep,
    hasGrand,
    available,
    levelCap,
    range,
    goal,
    meet,
    canUse,
    use,
    toggle,
    chainAll,
    setGrandLevel,
    wildDefeated,
    rewardZoneLevel,
    tryPassword,
    winContest,
    winDuel,
    noteAmbush,
    reset,
  }
}, {
  persist: true,
})
