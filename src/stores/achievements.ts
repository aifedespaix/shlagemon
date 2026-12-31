import type { DexShlagemon } from '~/type/shlagemon'
import type { EtronSignal } from '~/utils/etronTriggers'
import { defineStore } from 'pinia'
import { nextTick } from 'vue'
import { arcSteps } from '~/data/quests'
import { questSeries } from '~/data/questSeries'
import { zonesData } from '~/data/zones'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { achievementReward, isAnomalyAchievement } from '~/utils/achievementMeta'
import { dayKey } from '~/utils/dayKey'
import { notifyEtron } from '~/utils/etronNotify'
import { featureSeries } from '~/utils/featureAchievements'
import { featureAchievementValues } from '~/utils/featureAchievementValues'
import { formatCompact } from '~/utils/formatCompact'
import { openAchievementAction } from '~/utils/notificationActions'
import { hasShiny } from '~/utils/shiny'

export interface Achievement {
  id: string
  title: string
  description: string
  titleParams?: Record<string, unknown>
  descriptionParams?: Record<string, unknown>
  icon: string
}

export type AchievementEvent
  = | { type: 'capture', shiny?: boolean, ultra?: boolean }
    | { type: 'battle-win', stronger: boolean, species?: string, fachHour?: boolean }
    | { type: 'ambush-win' }
    | { type: 'arena-anomaly' }
    | { type: 'battle-loss' }
    | { type: 'item-used' }
    | { type: 'king-defeated' }
    | { type: 'minigame-win' }
    | { type: 'bar-round' }
    | { type: 'bar-all-gossips' }
    /** Geste compté tel quel par une série de `featureSeries`. */
    | { type: 'tally', key: string, n?: number }
    | { type: 'rest-start', id: string }
    | { type: 'rest-end', id: string, rested: boolean }

/** Entre 3 h et 5 h du matin, heure du joueur. */
function isDeadOfNight(date: Date): boolean {
  const hour = date.getHours()
  return hour >= 3 && hour < 5
}

export const useAchievementsStore = defineStore('achievements', () => {
  const game = useGameStore()
  const dex = useShlagedexStore()
  const progress = useZoneProgressStore()

  const defMap: Record<string, Achievement> = {}
  const recentlyUnlocked: Achievement[] = []

  const counters = reactive({
    captures: 0,
    wins: 0,
    winsStronger: 0,
    losses: 0,
    itemsUsed: 0,
    kings: 0,
    shiny: 0,
    minigameWins: 0,
    barRounds: 0,
    fachKills: 0,
    ambushWins: 0,
    arenaAnomalyWins: 0,
    arenaStreak: 0,
    arenaLastDay: '',
    tallies: {} as Record<string, number>,
    /** Shlagémon déposés fatigués à l'auberge, pas encore repris. */
    restPending: {} as Record<string, boolean>,
  })

  const unlocked = useLocalStorage<Record<string, number>>(
    'shlagemon_achievements',
    {},
  )

  const lastSeenCount = useLocalStorage(
    'shlagemon_achievements_seen',
    0,
  )

  /** Succès dont la récompense en boîtes a été récupérée. */
  const claimed = ref<Record<string, true>>({})

  function reset() {
    claimed.value = {}
    counters.captures = 0
    counters.wins = 0
    counters.winsStronger = 0
    counters.losses = 0
    counters.itemsUsed = 0
    counters.kings = 0
    counters.shiny = 0
    counters.minigameWins = 0
    counters.barRounds = 0
    counters.fachKills = 0
    counters.ambushWins = 0
    counters.arenaAnomalyWins = 0
    counters.arenaStreak = 0
    counters.arenaLastDay = ''
    counters.tallies = {}
    counters.restPending = {}
    unlocked.value = {}
    lastSeenCount.value = 0
  }

  function unlock(id: string) {
    if (!unlocked.value[id]) {
      unlocked.value[id] = Date.now()
      const def = defMap[id]
      if (def)
        recentlyUnlocked.push(def)
    }
  }

  function consumeUnlocked(): Achievement[] {
    const list = recentlyUnlocked.slice()
    recentlyUnlocked.length = 0
    return list
  }

  const defs: Achievement[] = []
  const moneyThresholds = [100, 1000, 10000, 100000, 1000000]
  moneyThresholds.forEach((n) => {
    const def = {
      id: `money-${n}`,
      title: `${formatCompact(n)} Shlagédollars`,
      description: `Accumuler au moins ${formatCompact(n)} Shlagédollars pour montrer votre richesse.`,
      icon: 'carbon:money',
    }
    defs.push(def)
    defMap[def.id] = def
  })
  const captureThresholds = [1, 10, 100, 1000]
  captureThresholds.forEach((n) => {
    const def = {
      id: `capture-${n}`,
      title: n === 1
        ? 'Première capture'
        : `${formatCompact(n)} captures`,
      description: n === 1
        ? 'Attraper votre premier Shlagémon.'
        : `Attraper ${formatCompact(n)} Shlagémon différents durant vos aventures.`,
      icon: 'mdi:pokeball',
    }
    defs.push(def)
    defMap[def.id] = def
  })
  const levelThresholds = Array.from({ length: 10 }, (_, i) => (i + 1) * 10)
  levelThresholds.forEach((lvl) => {
    const def = {
      id: `avg-${lvl}`,
      title: `Niveau moyen ${lvl}`,
      description: `Atteindre un niveau moyen de ${lvl} pour votre équipe.`,
      icon: 'carbon:chart-line',
    }
    defs.push(def)
    defMap[def.id] = def
  })
  const winThresholds = [1, 10, 100, 1000, 10000]
  winThresholds.forEach((n) => {
    const defWin = {
      id: `win-${n}`,
      title: n === 1
        ? 'Première victoire'
        : `${formatCompact(n)} victoires`,
      description: n === 1
        ? 'Remporter votre premier combat.'
        : `Remporter ${formatCompact(n)} combats contre vos adversaires.`,
      icon: 'carbon:trophy',
    }
    defs.push(defWin)
    defMap[defWin.id] = defWin
    const defStrong = {
      id: `stronger-${n}`,
      title: n === 1
        ? 'Première victoire difficile'
        : `${formatCompact(n)} victoires difficiles`,
      description: n === 1
        ? 'Vaincre un adversaire plus puissant que vous.'
        : `Vaincre ${formatCompact(n)} adversaires plus puissants que vous.`,
      icon: 'carbon:fire',
    }
    defs.push(defStrong)
    defMap[defStrong.id] = defStrong
  })
  const lossThresholds = [1, 10, 100, 1000]
  lossThresholds.forEach((n) => {
    const def = {
      id: `loss-${n}`,
      title:
        n === 1
          ? 'Première tôle'
          : n === 10
            ? 'Serial loser'
            : n === 100
              ? 'Maître de la lose'
              : 'Légende du défaitisme',
      description:
        n === 1
          ? 'Se prendre sa première branlée, ça forge le caractère.'
          : n === 10
            ? 'Enchaîner 10 défaites d\'affilée. On croit en toi... peut-être.'
            : n === 100
              ? 'Accumuler 100 défaites mémorables. La classe, non ?'
              : 'Survivre à 1000 humiliations. Respect éternel.',
      icon: 'mdi:skull-crossbones',
    }
    defs.push(def)
    defMap[def.id] = def
  })
  const shinyThresholds = [1, 10, 100, 1000]
  shinyThresholds.forEach((n) => {
    const def = {
      id: `shiny-${n}`,
      title: `stores.achievements.shinyTitles.${n}`,
      description: 'stores.achievements.shinyDescription',
      descriptionParams: {
        n: formatCompact(n),
      },
      icon: 'carbon:star',
    }
    defs.push(def)
    defMap[def.id] = def
  })

  const rarity100Thresholds = [1, 10, 50, 100]
  rarity100Thresholds.forEach((n) => {
    const def = {
      id: `rarity100-${n}`,
      title: 'stores.achievements.rarity100Title',
      titleParams: { n },
      description: 'stores.achievements.rarity100Description',
      descriptionParams: { n },
      icon: 'mdi:diamond',
    }
    defs.push(def)
    defMap[def.id] = def
  })

  // Anomalie : ultra shiny, rareté 200, niveau 200 (cachés avant l'anomalie).
  const ultraThresholds = [1, 10, 50, 100]
  ultraThresholds.forEach((n) => {
    const def = {
      id: `ultra-${n}`,
      title: 'stores.achievements.ultraTitle',
      titleParams: { n },
      description: 'stores.achievements.ultraDescription',
      descriptionParams: { n },
      icon: 'mdi:star-four-points',
    }
    defs.push(def)
    defMap[def.id] = def
  })
  const rarity200Thresholds = [1, 10, 50, 100]
  rarity200Thresholds.forEach((n) => {
    const def = {
      id: `rarity200-${n}`,
      title: 'stores.achievements.rarity200Title',
      titleParams: { n },
      description: 'stores.achievements.rarity200Description',
      descriptionParams: { n },
      icon: 'mdi:diamond-stone',
    }
    defs.push(def)
    defMap[def.id] = def
  })
  const lvl200Thresholds = [1, 10, 100]
  lvl200Thresholds.forEach((n) => {
    const def = {
      id: `lvl200-${n}`,
      title: 'stores.achievements.lvl200Title',
      titleParams: { n },
      description: 'stores.achievements.lvl200Description',
      descriptionParams: { n },
      icon: 'carbon:skill-level-expert',
    }
    defs.push(def)
    defMap[def.id] = def
  })
  const fachThresholds = [10, 50, 200, 1000]
  fachThresholds.forEach((n) => {
    const def = {
      id: `fach-${n}`,
      title: 'stores.achievements.fachTitle',
      titleParams: {
        n: formatCompact(n),
      },
      description: 'stores.achievements.fachDescription',
      descriptionParams: {
        n: formatCompact(n),
      },
      icon: 'mdi:clock-alert-outline',
    }
    defs.push(def)
    defMap[def.id] = def
  })
  const ambushThresholds = [1, 10, 50]
  ambushThresholds.forEach((n) => {
    const def = {
      id: `ambush-${n}`,
      title: 'stores.achievements.ambushTitle',
      titleParams: { n },
      description: 'stores.achievements.ambushDescription',
      descriptionParams: { n },
      icon: 'mdi:crown-outline',
    }
    defs.push(def)
    defMap[def.id] = def
  })
  const resistance = useResistanceStore()
  const login = useLoginCalendarStore()
  const resistanceThresholds = [5, 10, 17]
  resistanceThresholds.forEach((n) => {
    const def = {
      id: `resistance-${n}`,
      title: 'stores.achievements.resistanceTitle',
      titleParams: { n },
      description: 'stores.achievements.resistanceDescription',
      descriptionParams: { n },
      icon: 'mdi:shield-star-outline',
    }
    defs.push(def)
    defMap[def.id] = def
  })
  const purThresholds = [1000, 10000, 100000]
  purThresholds.forEach((n) => {
    const def = {
      id: `pur-${n}`,
      title: 'stores.achievements.purTitle',
      titleParams: {
        n: formatCompact(n),
      },
      description: 'stores.achievements.purDescription',
      descriptionParams: {
        n: formatCompact(n),
      },
      icon: 'mdi:flask-outline',
    }
    defs.push(def)
    defMap[def.id] = def
  })
  const arenaAnoThresholds = [1, 10, 50]
  arenaAnoThresholds.forEach((n) => {
    const def = {
      id: `arenaano-${n}`,
      title: 'stores.achievements.arenaanoTitle',
      titleParams: { n },
      description: 'stores.achievements.arenaanoDescription',
      descriptionParams: { n },
      icon: 'mdi:sword-cross',
    }
    defs.push(def)
    defMap[def.id] = def
  })
  const arenaStreakThresholds = [3, 7]
  arenaStreakThresholds.forEach((n) => {
    const def = {
      id: `arenastreak-${n}`,
      title: 'stores.achievements.arenastreakTitle',
      titleParams: { n },
      description: 'stores.achievements.arenastreakDescription',
      descriptionParams: { n },
      icon: 'mdi:calendar-star',
    }
    defs.push(def)
    defMap[def.id] = def
  })
  const loginThresholds = [7, 30]
  loginThresholds.forEach((n) => {
    const def = {
      id: `login-${n}`,
      title: 'stores.achievements.loginTitle',
      titleParams: { n },
      description: 'stores.achievements.loginDescription',
      descriptionParams: { n },
      icon: 'mdi:calendar-check',
    }
    defs.push(def)
    defMap[def.id] = def
  })
  const ultraMasterDef = {
    id: 'ultra-master',
    title: 'stores.achievements.ultraMasterTitle',
    description: 'stores.achievements.ultraMasterDescription',
    icon: 'mdi:pokeball',
  }
  defs.push(ultraMasterDef)
  defMap[ultraMasterDef.id] = ultraMasterDef
  const anomalySummitDefs = [
    { id: 'dex-ultra-all', key: 'dexUltraAll', icon: 'mdi:star-shooting' },
    { id: 'dex-rarity200-all', key: 'dexRarity200All', icon: 'mdi:crown-circle' },
    { id: 'boss-final', key: 'bossFinal', icon: 'mdi:skull-crossbones-outline' },
  ]
  anomalySummitDefs.forEach((s) => {
    const def = {
      id: s.id,
      title: `stores.achievements.${s.key}Title`,
      description: `stores.achievements.${s.key}Description`,
      icon: s.icon,
    }
    defs.push(def)
    defMap[def.id] = def
  })

  const itemThresholds = [1, 10, 100, 1000, 10000]
  const itemTitleKeys: Record<number, string> = {
    1: 'firstPurchase',
    10: 'serialBuyer',
    100: 'shopaholic',
    1000: 'bankruptcy',
    10000: 'highRoller',
  }
  itemThresholds.forEach((n) => {
    const def = {
      id: `item-${n}`,
      title: `stores.achievements.itemTitles.${itemTitleKeys[n]}`,
      description: 'stores.achievements.itemDescription',
      descriptionParams: {
        n: formatCompact(n),
        s: n > 1
          ? 's'
          : '',
      },
      icon: 'carbon:shopping-bag',
    }
    defs.push(def)
    defMap[def.id] = def
  })

  const minigameThresholds = [1, 5, 10]
  minigameThresholds.forEach((n) => {
    const def = {
      id: `minigame-${n}`,
      title: n === 1
        ? 'Première partie gagnée'
        : `${n} victoires mini-jeu`,
      description: `Remporter ${n} partie${n > 1
        ? 's'
        : ''} d\u2019un mini-jeu.`,
      icon: 'carbon:game-console',
    }
    defs.push(def)
    defMap[def.id] = def
  })

  const barRoundThresholds = [1, 10, 50]
  barRoundThresholds.forEach((n) => {
    const def = {
      id: `bar-round-${n}`,
      title: `stores.achievements.barRoundTitles.${n}`,
      description: 'stores.achievements.barRoundDescription',
      descriptionParams: { n },
      icon: 'game-icons:beer-stein',
    }
    defs.push(def)
    defMap[def.id] = def
  })
  const barRegular = {
    id: 'bar-all-gossips',
    title: 'stores.achievements.barRegularTitle',
    description: 'stores.achievements.barRegularDescription',
    icon: 'game-icons:drinking',
  }
  defs.push(barRegular)
  defMap[barRegular.id] = barRegular

  const kingThresholds = [1, 2, 3, 4, 5, 6, 7, 10, 15]
  kingThresholds.forEach((n) => {
    const def = {
      id: `king-${n}`,
      title: n === 1
        ? 'Premier roi'
        : `${n} rois vaincus`,
      description: `Terrasser ${n} roi${n > 1
        ? 's'
        : ''} de zone pour restaurer la paix.`,
      icon: 'mdi:crown',
    }
    defs.push(def)
    defMap[def.id] = def
  })

  const zoneWinThresholds = [10, 100, 1000]
  zonesData.forEach((z) => {
    const zoneName = z.name

    if (z.completionAchievement) {
      const def = {
        id: `zone-${z.id}-complete`,
        title: z.completionAchievement,
        description: 'stores.achievements.zoneCompleteDescription',
        descriptionParams: { zone: zoneName },
        icon: 'mdi:map-marker-check',
      }
      defs.push(def)
      defMap[def.id] = def
    }
    if (z.type === 'sauvage') {
      const shinyDef = {
        id: `zone-${z.id}-shiny`,
        title: 'stores.achievements.zoneShinyTitle',
        titleParams: { zone: z.name },
        description: 'stores.achievements.zoneShinyDescription',
        descriptionParams: { zone: z.name },
        icon: 'mdi:star-shooting-outline',
      }
      defs.push(shinyDef)
      defMap[shinyDef.id] = shinyDef

      const rarityDef = {
        id: `zone-${z.id}-rarity-100`,
        title: 'stores.achievements.zoneRarityTitle',
        titleParams: { zone: z.name },
        description: 'stores.achievements.zoneRarityDescription',
        descriptionParams: { zone: z.name },
        icon: 'mdi:diamond',
      }
      defs.push(rarityDef)
      defMap[rarityDef.id] = rarityDef
      const ultraDef = {
        id: `zone-${z.id}-ultra`,
        title: 'stores.achievements.zoneUltraTitle',
        titleParams: { zone: z.name },
        description: 'stores.achievements.zoneUltraDescription',
        descriptionParams: { zone: z.name },
        icon: 'mdi:star-four-points-outline',
      }
      defs.push(ultraDef)
      defMap[ultraDef.id] = ultraDef

      const rarity200Def = {
        id: `zone-${z.id}-rarity-200`,
        title: 'stores.achievements.zoneRarity200Title',
        titleParams: { zone: z.name },
        description: 'stores.achievements.zoneRarity200Description',
        descriptionParams: { zone: z.name },
        icon: 'mdi:diamond-outline',
      }
      defs.push(rarity200Def)
      defMap[rarity200Def.id] = rarity200Def
      zoneWinThresholds.forEach((n) => {
        const count = formatCompact(n)
        const def = {
          id: `zone-${z.id}-win-${n}`,
          title: 'stores.achievements.zoneWinTitle',
          titleParams: { n: count, zone: zoneName },
          description: 'stores.achievements.zoneWinDescription',
          descriptionParams: { n: count, zone: zoneName },
          icon: 'carbon:sword',
        }
        defs.push(def)
        defMap[def.id] = def
      })
    }
  })

  // extra achievements
  const teamDef = {
    id: 'team-6',
    title: 'Équipe complète',
    description: 'Former une équipe composée de 6 Shlagémon.',
    icon: 'carbon:user-multiple',
  }
  defs.push(teamDef)
  defMap[teamDef.id] = teamDef

  const dexCompletionThresholds = [10, 50, 75, 99, 100]
  dexCompletionThresholds.forEach((pct) => {
    const def = {
      id: `dex-${pct}`,
      title:
        pct === 10
          ? 'Petit curieux'
          : pct === 50
            ? 'À mi-chemin'
            : pct === 75
              ? 'Expert du Dex'
              : pct === 99
                ? 'Plus qu\'un !'
                : 'Archiviste suprême',
      description: `Atteindre ${pct}% de complétion du Shlagédex en capturant suffisamment de créatures.`,
      icon: 'mdi:book-open-page-variant',
    }
    defs.push(def)
    defMap[def.id] = def
  })

  const lvl100Thresholds = [1, 10, 100]
  lvl100Thresholds.forEach((n) => {
    const def = {
      id: `lvl100-${n}`,
      title:
        n === 1
          ? 'Champion solo'
          : n === 10
            ? 'Dresseur mythique'
            : 'Légende vivante',
      description: `Avoir ${n} Shlagémon au niveau 100 dans votre Shlagédex.`,
      icon: 'carbon:skill-level-advanced',
    }
    defs.push(def)
    defMap[def.id] = def
  })

  const fullDexDef = {
    id: 'dex-full-100',
    title: 'Shlagémaster ultime',
    description:
      'Compléter le Shlagédex avec toutes les créatures élevées au niveau 100.',
    icon: 'mdi:account-crown',
  }
  defs.push(fullDexDef)
  defMap[fullDexDef.id] = fullDexDef

  featureSeries.forEach((s) => {
    s.thresholds.forEach((n) => {
      const def = {
        id: `${s.key}-${n}`,
        title: `stores.achievements.feature.${s.key}.${n}.t`,
        description: `stores.achievements.feature.${s.key}.${n}.d`,
        icon: s.icon,
      }
      defs.push(def)
      defMap[def.id] = def
    })
  })
  /** Une série de quêtes finie (l'arc d'Ondéjeune compris), et toutes à la fois. */
  const questGroups = [
    ...questSeries.map(q => ({ id: q.id, last: q.steps.at(-1)!.id })),
    {
      id: 'ondejeune',
      last: arcSteps.at(-1)!,
    },
  ]
  for (const id of [
    ...questGroups.map(g => g.id),
    'all',
  ]) {
    const def = {
      id: `series-${id}`,
      title: `data.questSeries.${id}.title`,
      description: `data.questSeries.${id}.reward`,
      icon: 'mdi:script-text',
    }
    defs.push(def)
    defMap[def.id] = def
  }

  const hiddenSeries = new Map(featureSeries.flatMap(s => s.hidden
    ? s.thresholds.map(n => [`${s.key}-${n}`, s.hidden] as const)
    : []))
  /** Le titre d'une quête secrète vendrait la mèche. */
  const secretQuests = new Set(questSeries.filter(q => q.secret).map(q => `series-${q.id}`))

  const anomalyQuests = new Set(questSeries.filter(q => q.anomaly).map(q => `series-${q.id}`))
  const anomaly = useAnomalyStore()
  const slipRoad = useSlipRoadStore()
  function isVisible(id: string): boolean {
    if (unlocked.value[id])
      return true
    if (secretQuests.has(id))
      return false
    if (anomalyQuests.has(id))
      return anomaly.active
    const hidden = hiddenSeries.get(id as `${string}-${number}`)
    if (hidden)
      return hidden === 'slip' && slipRoad.discovered
    // Le boss final reste secret tant qu'il ne s'est pas montré.
    if (id === 'boss-final')
      return anomaly.finalAvailable
    return anomaly.active || !isAnomalyAchievement(id)
  }
  /** Anomalie et secrets : cachés tant qu'ils ne sont pas révélés. */
  const visibleDefs = computed(() => defs.filter(d => isVisible(d.id)))

  const list = computed(() =>
    visibleDefs.value.map(d => ({
      ...d,
      achieved: !!unlocked.value[d.id],
      unlockedAt: typeof unlocked.value[d.id] === 'number'
        ? unlocked.value[d.id]
        : null,
    })),
  )
  const unlockedList = computed(() => list.value.filter(a => a.achieved))

  /** Succès débloqués dont la boîte n'a pas encore été récupérée. */
  const claimableList = computed(() =>
    unlockedList.value.filter(a => achievementReward(a.id) && !claimed.value[a.id]),
  )
  const claimableBoxCount = computed(() =>
    claimableList.value.reduce((sum, a) => sum + (achievementReward(a.id)?.count ?? 0), 0),
  )

  function isClaimed(id: string): boolean {
    return !!claimed.value[id]
  }

  /**
   * Récupère les boîtes d'un succès débloqué. La clé `achievement:<id>:<n>`
   * empêche tout double gain, même si la sauvegarde est rechargée.
   * @returns Le nombre de boîtes ajoutées.
   */
  function claim(id: string): number {
    const reward = achievementReward(id)
    if (!reward || !unlocked.value[id] || claimed.value[id])
      return 0
    const loot = useLootBoxStore()
    let given = 0
    for (let i = 0; i < reward.count; i++) {
      if (loot.grant(reward.tier, 'achievement', `achievement:${id}:${i}`))
        given++
    }
    claimed.value[id] = true
    return given
  }

  function claimAll(ids?: string[]): number {
    const targets = ids ?? claimableList.value.map(a => a.id)
    return targets.reduce((sum, id) => sum + claim(id), 0)
  }
  const hasAny = computed(() => unlockedList.value.length > 0)
  const unlockedCount = computed(() => unlockedList.value.length)
  const hasNewUnlocked = computed(() => unlockedCount.value > lastSeenCount.value)

  function markAllSeen() {
    lastSeenCount.value = unlockedCount.value
  }

  function tally(key: string, n = 1) {
    counters.tallies[key] = (counters.tallies[key] ?? 0) + n
  }

  function handleEvent(e: AchievementEvent) {
    switch (e.type) {
      case 'capture':
        counters.captures += 1
        if (e.shiny || e.ultra)
          counters.shiny += 1
        if (e.ultra)
          unlock('ultra-master')
        // Ensure zone-related achievements are evaluated for each capture
        // to immediately unlock completion rewards when the last required
        // Shlagémon of a zone is obtained.
        checkZoneAchievements()
        break
      case 'battle-win':
        counters.wins += 1
        if (e.stronger)
          counters.winsStronger += 1
        if (e.fachHour)
          counters.fachKills += 1
        // Succès secret « Couche-tard ».
        if (isDeadOfNight(new Date()))
          tally('nightowl')
        break
      case 'arena-anomaly': {
        counters.arenaAnomalyWins += 1
        const today = dayKey(Date.now())
        if (counters.arenaLastDay !== today) {
          counters.arenaStreak = counters.arenaLastDay === dayKey(Date.now() - 86_400_000)
            ? counters.arenaStreak + 1
            : 1
          counters.arenaLastDay = today
        }
        break
      }
      case 'ambush-win':
        counters.ambushWins += 1
        break
      case 'battle-loss':
        counters.losses += 1
        break
      case 'item-used':
        counters.itemsUsed += 1
        break
      case 'king-defeated':
        counters.kings += 1
        break
      case 'minigame-win':
        counters.minigameWins += 1
        break
      case 'bar-round':
        counters.barRounds += 1
        // Compteur lu par les quêtes de fête.
        tally('round')
        break
      case 'bar-all-gossips':
        unlock('bar-all-gossips')
        break
      case 'tally':
        tally(e.key, e.n)
        break
      case 'rest-start':
        counters.restPending[e.id] = true
        break
      case 'rest-end':
        if (counters.restPending[e.id] && e.rested)
          tally('rest')
        delete counters.restPending[e.id]
        break
    }
  }

  function checkThresholds(value: number, prefix: string, thresholds: number[]) {
    thresholds.forEach((n) => {
      if (value >= n)
        unlock(`${prefix}-${n}`)
    })
  }

  const thresholdMap = {
    'money': moneyThresholds,
    'capture': captureThresholds,
    'avg': levelThresholds,
    'win': winThresholds,
    'stronger': winThresholds,
    'loss': lossThresholds,
    'item': itemThresholds,
    'king': kingThresholds,
    'shiny': shinyThresholds,
    'minigame': minigameThresholds,
    'bar-round': barRoundThresholds,
    'rarity100': rarity100Thresholds,
    'ultra': ultraThresholds,
    'rarity200': rarity200Thresholds,
    'lvl200': lvl200Thresholds,
    'fach': fachThresholds,
    'ambush': ambushThresholds,
    'resistance': resistanceThresholds,
    'pur': purThresholds,
    'arenaano': arenaAnoThresholds,
    'arenastreak': arenaStreakThresholds,
    'login': loginThresholds,
  } as const

  const rarity100Count = computed(() => dex.shlagemons.filter(m => m.rarity >= 100).length)
  const ultraCount = computed(() => dex.shlagemons.filter(m => m.ultraUnlocked).length)
  const rarity200Count = computed(() => dex.shlagemons.filter(m => m.rarity >= 200).length)
  const level200Count = computed(() => dex.shlagemons.filter(m => m.lvl >= 200).length)

  const thresholdCounters = computed(() => ({
    'money': game.shlagidolar,
    'capture': counters.captures,
    'avg': dex.averageLevel,
    'win': counters.wins,
    'stronger': counters.winsStronger,
    'loss': counters.losses,
    'item': counters.itemsUsed,
    'king': counters.kings,
    'shiny': counters.shiny,
    'minigame': counters.minigameWins,
    'bar-round': counters.barRounds,
    'rarity100': rarity100Count.value,
    'ultra': ultraCount.value,
    'rarity200': rarity200Count.value,
    'lvl200': level200Count.value,
    'fach': counters.fachKills,
    'ambush': counters.ambushWins,
    'resistance': resistance.reached.length,
    'pur': game.shlagpurEarned,
    'arenaano': counters.arenaAnomalyWins,
    'arenastreak': counters.arenaStreak,
    'login': login.bestStreak,
  }))

  watch(thresholdCounters, (vals) => {
    Object.entries(thresholdMap).forEach(([key, thresholds]) => {
      const v = vals[key as keyof typeof vals]
      checkThresholds(v, key, thresholds as number[])
    })
  }, { immediate: true })

  const featureValues = featureAchievementValues(
    // Lu à travers un proxy : la sauvegarde remplace l'objet après coup.
    new Proxy({}, {
      get: (_, key: string) => counters.tallies?.[key],
    }) as Record<string, number>,
  )
  featureSeries.forEach((s) => {
    watch(featureValues[s.key], (value) => {
      const before = recentlyUnlocked.length
      checkThresholds(value, s.key, s.thresholds)
      // Ces compteurs bougent sans événement de succès : on annonce ici.
      if (recentlyUnlocked.length > before)
        nextTick(() => announceUnlocked(consumeUnlocked()))
    }, { immediate: true })
  })

  const quests = useQuestsStore()
  watch(() => questGroups.filter(g => quests.done[g.last]).map(g => g.id).join(), () => {
    const before = recentlyUnlocked.length
    const finished = questGroups.filter(g => quests.done[g.last])
    finished.forEach(g => unlock(`series-${g.id}`))
    // Les zones du Village F, secrètes, ne comptent pas dans « toutes les quêtes ».
    if (questGroups.every(g => anomalyQuests.has(`series-${g.id}`) || quests.done[g.last]))
      unlock('series-all')
    if (recentlyUnlocked.length > before)
      nextTick(() => announceUnlocked(consumeUnlocked()))
  }, { immediate: true })

  function checkZoneAchievements() {
    zonesData.forEach((z) => {
      if (!z.shlagemons?.length)
        return

      if (z.completionAchievement) {
        const capturedAll = z.shlagemons.every(base =>
          dex.shlagemons.some(m => m.base.id === base.id),
        )
        if (capturedAll)
          unlock(`zone-${z.id}-complete`)
      }

      if (z.type === 'sauvage') {
        const shinyAll = z.shlagemons.every(base =>
          dex.shlagemons.some(m => m.base.id === base.id && hasShiny(m)),
        )
        if (shinyAll)
          unlock(`zone-${z.id}-shiny`)

        const rarityAll = z.shlagemons.every(base =>
          dex.shlagemons.some(m => m.base.id === base.id && m.rarity >= 100),
        )
        if (rarityAll)
          unlock(`zone-${z.id}-rarity-100`)

        const ultraAll = z.shlagemons.every(base =>
          dex.shlagemons.some(m => m.base.id === base.id && m.ultraUnlocked),
        )
        if (ultraAll)
          unlock(`zone-${z.id}-ultra`)

        const rarity200All = z.shlagemons.every(base =>
          dex.shlagemons.some(m => m.base.id === base.id && m.rarity >= 200),
        )
        if (rarity200All)
          unlock(`zone-${z.id}-rarity-200`)
      }
    })
  }

  // Track the set of captured Shlagémon IDs instead of only the array length.
  // Watching the length alone misses cases where a different species replaces
  // an existing one without changing the overall count.
  const capturedIds = computed(() =>
    dex.shlagemons.map(m => m.base.id).sort().join(','),
  )
  const shinyIds = computed(() =>
    dex.shlagemons.filter(m => hasShiny(m)).map(m => m.base.id).sort().join(','),
  )
  const rarityIds = computed(() =>
    dex.shlagemons.filter(m => m.rarity >= 100).map(m => m.base.id).sort().join(','),
  )

  const ultraIds = computed(() =>
    dex.shlagemons.filter(m => m.ultraUnlocked).map(m => m.base.id).sort().join(','),
  )
  const rarity200Ids = computed(() =>
    dex.shlagemons.filter(m => m.rarity >= 200).map(m => m.base.id).sort().join(','),
  )
  watch(ultraIds, () => checkZoneAchievements(), { immediate: true })
  watch(rarity200Ids, () => checkZoneAchievements(), { immediate: true })
  watch(capturedIds, () => checkZoneAchievements(), { immediate: true })
  watch(shinyIds, () => checkZoneAchievements(), { immediate: true })
  watch(rarityIds, () => checkZoneAchievements(), { immediate: true })
  watch(progress.wins, (val) => {
    zonesData.forEach((z) => {
      if (z.type === 'village')
        return
      const count = val[z.id] || 0
      checkThresholds(count, `zone-${z.id}-win`, zoneWinThresholds)
    })
  }, { deep: true, immediate: true })

  const level100Count = computed(() =>
    dex.shlagemons.filter(m => m.lvl >= 100).length,
  )
  watch(
    () => dex.potentialCompletionPercent,
    v => checkThresholds(v, 'dex', dexCompletionThresholds),
    { immediate: true },
  )
  watch(level100Count, v => checkThresholds(v, 'lvl100', lvl100Thresholds))
  // Use explicit tuple typing when watching multiple sources
  watch(
    [
      () => dex.potentialCompletionPercent,
      level100Count,
      () => dex.shlagemons.length,
    ],
    () => {
      if (
        dex.potentialCompletionPercent === 100
        && dex.shlagemons.every(m => m.lvl >= 100)
      ) {
        unlock('dex-full-100')
      }
    },
    { immediate: true },
  )

  /** Toutes les espèces accessibles du Shlagédex remplissent `ok`. */
  function everySpecies(ok: (m: DexShlagemon) => boolean): boolean {
    const ids = dex.accessibleBaseIds
    if (!ids.size)
      return false
    for (const id of ids) {
      const mon = dex.shlagemons.find(m => m.base.id === id)
      if (!mon || !ok(mon))
        return false
    }
    return true
  }
  watch(
    [
      ultraIds,
      rarity200Ids,
      () => dex.shlagemons.length,
      () => anomaly.bossDefeated,
    ],
    () => {
      if (everySpecies(m => !!m.ultraUnlocked))
        unlock('dex-ultra-all')
      if (everySpecies(m => m.rarity >= 200))
        unlock('dex-rarity200-all')
      if (anomaly.bossDefeated)
        unlock('boss-final')
    },
    { immediate: true },
  )

  watch(() => dex.shlagemons.length, (v) => {
    if (v >= 6)
      unlock('team-6')
  })

  function getProgress(id: string): { value: number, max: number } | null {
    const numericMatch = id.match(/^(.*)-(\d+)$/)
    if (numericMatch) {
      const prefix = numericMatch[1]
      const max = Number(numericMatch[2])
      switch (prefix) {
        case 'money':
          return { value: game.shlagidolar, max }
        case 'capture':
          return { value: counters.captures, max }
        case 'avg':
          return { value: dex.averageLevel, max }
        case 'win':
          return { value: counters.wins, max }
        case 'stronger':
          return { value: counters.winsStronger, max }
        case 'loss':
          return { value: counters.losses, max }
        case 'item':
          return { value: counters.itemsUsed, max }
        case 'king':
          return { value: counters.kings, max }
        case 'shiny':
          return { value: counters.shiny, max }
        case 'minigame':
          return { value: counters.minigameWins, max }
        case 'dex':
          return { value: dex.potentialCompletionPercent, max }
        case 'lvl100':
          return { value: level100Count.value, max }
        case 'rarity100':
          return { value: rarity100Count.value, max }
        case 'ultra':
          return { value: ultraCount.value, max }
        case 'rarity200':
          return { value: rarity200Count.value, max }
        case 'lvl200':
          return { value: level200Count.value, max }
        case 'fach':
          return { value: counters.fachKills, max }
        case 'ambush':
          return { value: counters.ambushWins, max }
        case 'resistance':
          return { value: resistance.reached.length, max }
        case 'pur':
          return { value: game.shlagpurEarned, max }
        case 'arenaano':
          return { value: counters.arenaAnomalyWins, max }
        case 'arenastreak':
          return { value: counters.arenaStreak, max }
        case 'login':
          return { value: login.bestStreak, max }
        case 'team':
          return { value: dex.shlagemons.length, max }
      }

      if (featureValues[prefix]) {
        return {
          value: Math.min(featureValues[prefix](), max),
          max,
        }
      }

      const zoneWin = prefix.match(/^zone-(.*)-win$/)
      if (zoneWin)
        return { value: progress.wins[zoneWin[1]] || 0, max }
    }

    const zoneShiny = id.match(/^zone-(.*)-shiny$/)
    if (zoneShiny) {
      const zoneId = zoneShiny[1]
      const zone = zonesData.find(z => z.id === zoneId)
      if (zone && zone.shlagemons?.length) {
        const shiny = zone.shlagemons.filter(base =>
          dex.shlagemons.some(m => m.base.id === base.id && hasShiny(m)),
        ).length
        return { value: shiny, max: zone.shlagemons.length }
      }
    }

    const zoneUltra = id.match(/^zone-(.*)-ultra$/)
    if (zoneUltra) {
      const zone = zonesData.find(z => z.id === zoneUltra[1])
      if (zone && zone.shlagemons?.length) {
        const n = zone.shlagemons.filter(base =>
          dex.shlagemons.some(m => m.base.id === base.id && m.ultraUnlocked),
        ).length
        return { value: n, max: zone.shlagemons.length }
      }
    }

    const zoneRarity200 = id.match(/^zone-(.*)-rarity-200$/)
    if (zoneRarity200) {
      const zone = zonesData.find(z => z.id === zoneRarity200[1])
      if (zone && zone.shlagemons?.length) {
        const n = zone.shlagemons.filter(base =>
          dex.shlagemons.some(m => m.base.id === base.id && m.rarity >= 200),
        ).length
        return { value: n, max: zone.shlagemons.length }
      }
    }

    const zoneRarity = id.match(/^zone-(.*)-rarity-100$/)
    if (zoneRarity) {
      const zoneId = zoneRarity[1]
      const zone = zonesData.find(z => z.id === zoneId)
      if (zone && zone.shlagemons?.length) {
        const rare = zone.shlagemons.filter(base =>
          dex.shlagemons.some(m => m.base.id === base.id && m.rarity >= 100),
        ).length
        return { value: rare, max: zone.shlagemons.length }
      }
    }

    const zoneComplete = id.match(/^zone-(.*)-complete$/)
    if (zoneComplete) {
      const zoneId = zoneComplete[1]
      const zone = zonesData.find(z => z.id === zoneId)
      if (zone && zone.shlagemons?.length) {
        const captured = zone.shlagemons.filter(base =>
          dex.shlagemons.some(m => m.base.id === base.id),
        ).length
        return { value: captured, max: zone.shlagemons.length }
      }
    }

    return null
  }

  return {
    list,
    unlockedList,
    hasAny,
    hasNewUnlocked,
    claimableList,
    claimableBoxCount,
    isClaimed,
    claim,
    claimAll,
    claimed,
    handleEvent,
    reset,
    markAllSeen,
    getProgress,
    counters,
    consumeUnlocked,
  }
}, {
  persist: {
    pick: ['counters', 'claimed'],
  },
})

function translate(key: string, params?: Record<string, unknown>): string {
  const resolved: Record<string, unknown> = {}
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      resolved[name] = typeof value === 'string' && i18n.global.te(value)
        ? i18n.global.t(value)
        : value
    }
  }
  return i18n.global.te(key)
    ? i18n.global.t(key, resolved)
    : key
}

/** The market reads the player's actions: which signal an event is, if any. */
function marketSignal(event: AchievementEvent): EtronSignal | null {
  switch (event.type) {
    case 'battle-win': return event.species
      ? { type: 'win', species: event.species }
      : null
    case 'battle-loss': return { type: 'loss' }
    case 'capture': return { type: 'capture', shiny: !!event.shiny }
    case 'king-defeated': return { type: 'king' }
    case 'bar-round': return { type: 'bar' }
    case 'minigame-win': return { type: 'minigame' }
    case 'item-used': return { type: 'item' }
    default: return null
  }
}

/** Au-delà, un seul message résume la salve (vieille sauvegarde rattrapée). */
const MAX_ACHIEVEMENT_TOASTS = 3

function announceUnlocked(unlocked: Achievement[]) {
  if (!unlocked.length)
    return
  notifyEtron({ type: 'achievement' })
  if (unlocked.length > MAX_ACHIEVEMENT_TOASTS) {
    toast.success(i18n.global.t('stores.achievements.summary', { n: unlocked.length }), {
      category: 'achievement',
      level: 1,
      action: openAchievementAction(unlocked[0].id),
    })
    return
  }
  unlocked.forEach((def) => {
    const title = translate(def.title, def.titleParams)
    const message = i18n.global.t('stores.achievements.unlocked', { title })
    toast.success(message, {
      category: 'achievement',
      level: 1,
      action: openAchievementAction(def.id),
    })
  })
}

export async function notifyAchievement(event: AchievementEvent) {
  const store = useAchievementsStore()
  store.handleEvent(event)
  const signal = marketSignal(event)
  if (signal)
    notifyEtron(signal)
  await nextTick()
  announceUnlocked(store.consumeUnlocked())
}
