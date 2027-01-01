import type { SeriesStep } from '~/data/questSeries'
import type { LootTierId } from '~/type/lootbox'
import type { QuestStep, QuestTarget } from '~/type/quest'
import type { SavageZoneId } from '~/type/zone'
import type { DailyContext } from '~/utils/dailyQuests'
import type { NotificationPoi } from '~/utils/notificationActions'
import type { QuestFacts } from '~/utils/quests'
import { createSharedComposable } from '@vueuse/core'
import { getActivePinia } from 'pinia'
import { eggTypeMap } from '~/constants/egg'
import { APPEAU_STEPS, appeaux } from '~/data/appeaux'
import { getArenaByZoneId } from '~/data/arenas'
import { ARC_LEVEL, ARC_VILLAGE, arcSteps, bookStampId, bookStamps, discoveries, savageQuestZones, zoneBooks } from '~/data/quests'
import { questSeries } from '~/data/questSeries'
import { allShlagemons } from '~/data/shlagemons'
import { VF_BOTTLE_WINS, VF_MISSIONS } from '~/data/villageF'
import { zonesData } from '~/data/zones'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { useQuestDetailStore } from '~/stores/questDetail'
import { useQuestsStore } from '~/stores/quests'
import { dailyClaimable, drawDaily, drawReplacement } from '~/utils/dailyQuests'
import { dayKey } from '~/utils/dayKey'
import { featureAchievementValues } from '~/utils/featureAchievementValues'
import { LAB_UNLOCK_SPECIES } from '~/utils/labObjective'
import { dollarsPerWin } from '~/utils/lootEconomy'
import { actionBlockedReason, isZoneReachable, nearestTravelAction, openAction, travelToZoneAction } from '~/utils/notificationActions'
import { chapterComplete, currentStep, nextArcStep, ownsSpecies, satisfiedQuests, visibleChapters } from '~/utils/quests'

/** Une ligne « quête ici » de la fiche d'une zone sur la carte. */
export interface ZoneQuest {
  /** Nombre de quêtes résumées par cette ligne. */
  count?: number
  /** Identifiant de la modale de détails : `main:…`, `book:…`, `discover:…` ou `arc`. */
  id: string
  kind: 'main' | 'book' | 'discovery' | 'arc' | 'series'
  title: string
  detail: string
}

export interface QuestPlace {
  zone: string
  done: boolean
}

type PoiTarget = Extract<QuestTarget, { kind: 'poi' }>['poi']

/** Panneau qu'ouvre chaque bâtiment. */
const PANEL_OF: Record<PoiTarget, string> = {
  arena: 'arena',
  bar: 'bar',
  breeding: 'breeding',
  casino: 'casino',
  couch: 'couch',
  dojo: 'dojo',
  emmosuce: 'emmosuce',
  factory: 'factory',
  laboratory: 'laboratory',
  minigame: 'miniGame',
  nightclub: 'nightclub',
  palombiere: 'palombiere',
  poulailler: 'poulailler',
  restHome: 'restHome',
  shop: 'shop',
  workbench: 'workbench',
}

export interface StepProgress {
  value: number
  min: number
  /** Pourquoi le compte n'avance pas encore. */
  note?: string
}

const legendaries = allShlagemons.filter(m => m.speciality === 'legendary')

export interface QuestReward {
  dollars?: number
  shlagpur?: number
  balls?: { id: 'shlageball' | 'super-shlageball' | 'hyper-shlageball', qty: number }
  box?: LootTierId
  /** Objet unique (fin de certaines séries). */
  item?: string
}

/** Lecture des quêtes : conditions, récompenses et raccourcis. */
export const useQuests = createSharedComposable(() => {
  const store = useQuestsStore()
  const pcApps = usePcApps()
  const dex = useShlagedexStore()
  const zone = useZoneStore()
  const lock = useFeatureLockStore()
  const progress = useZoneProgressStore()
  const player = usePlayerStore()
  const anomaly = useAnomalyStore()
  const resistance = useResistanceStore()
  const laboratory = useLaboratoryStore()
  const achievements = useAchievementsStore()
  const festival = useFestival()
  const pcFiles = usePcFilesStore()
  const factory = useFactoryStore()
  const emmosuce = useEmmosuceStore()
  const casino = useCasinoStore()
  const pcGames = usePcGamesStore()
  const miniGame = useMiniGameStore()
  const etron = useEtronStore()
  const multiExp = useMultiExpStore()
  const appeau = useAppeauStore()
  const finalBoss = useFinalBossStore()
  const club = useNightclubStore()

  const owned = computed(() => {
    const best: Record<string, number> = {}
    for (const mon of dex.shlagemons)
      best[mon.base.id] = Math.max(best[mon.base.id] ?? 0, mon.rarity)
    return best
  })

  /** Seuls les compteurs cités par une série sont lus (le temps de jeu bouge chaque seconde). */
  function seriesStats(multiExpOn: boolean): Record<string, number> {
    const values = featureAchievementValues(achievements.counters.tallies)
    const extra: Record<string, () => number> = {
      kings: () => Object.values(progress.kingsDefeated).filter(Boolean).length,
      // Un fichier jeté, ou déjà une corbeille vidée.
      bin: () => pcFiles.trashed.length + (achievements.counters.tallies.trash ?? 0),
      multiexp: () => multiExpOn
        ? 1
        : 0,
      captures: () => achievements.counters.captures,
      wins: () => achievements.counters.wins,
      shiny: () => achievements.counters.shiny,
      // Les premiers pas à l'Établi se lisent dans sa sauvegarde.
      anvilmet: () => Number(useWorkbenchStore().met),
      // Le Schlagumba garde un record par morceau et difficulté : les danses passées comptent.
      clubtracks: () => new Set(Object.keys(club.records).map(key => key.split(':')[0])).size,
      rarity100: () => dex.shlagemons.filter(m => m.rarity >= 100).length,
      ...Object.fromEntries(appeaux.flatMap((a, i) => a.steps.map((_, j) => [
        `appeau-${i + 1}-${j + 1}`,
        () => Number(appeau.tier > i || (appeau.tier === i && appeau.step > j)),
      ]))),
    }
    const vf = useVillageFStore()
    extra.vfsignal = () => Number(vf.found)
    extra.vfland = () => Number(vf.arrived)
    for (const { id } of VF_MISSIONS) {
      extra[`vfradio:${id}`] = () => Number(!!vf.radio[id])
      extra[`vfwins:${id}`] = () => vf.wins[id] ?? 0
      extra[`vfcaps:${id}`] = () => vf.captures[id] ?? 0
      extra[`vftags:${id}`] = () => vf.tags[id] ?? 0
      extra[`vfcustoms:${id}`] = () => Number(vf.customs[id] !== undefined)
      extra[`vfraid:${id}`] = () => Number(!!vf.raid[id])
    }
    const out: Record<string, number> = {}
    for (const { stat } of questSeries.flatMap(s => s.steps)) {
      out[stat] ??= stat.startsWith('king:')
        ? Number(!!progress.kingsDefeated[stat.slice(5)])
        : (extra[stat] ?? values[stat])?.() ?? 0
    }
    return out
  }

  const stats = computed(() => seriesStats(multiExp.unlocked && multiExp.receivers.length > 0))

  /**
   * Étapes de la quête principale qui se comptent. Les autres sont des gestes
   * à faire une fois.
   */
  const mainCounts: Partial<Record<string, () => [number, number]>> = {
    lab: () => [dex.shlagemons.filter(m => m.base.speciality !== 'legendary').length, LAB_UNLOCK_SPECIES],
    legends: () => [legendaries.filter(m => m.id in owned.value).length, legendaries.length],
    fulldex: () => [Object.keys(owned.value).length, allShlagemons.length],
    // Adversaires battus (le total n'est connu qu'une fois le combat entamé).
    finalboss: () => [finalBoss.index, finalBoss.total],
  }

  /** Épreuve d'appeau en cours : son compte est tenu par le store des appeaux. */
  function appeauProgress(stat: string): StepProgress | null {
    const goal = appeau.goal
    if (!goal || goal.need <= 1 || stat !== `appeau-${appeau.tier + 1}-${appeau.step + 1}`)
      return null
    return {
      value: goal.value,
      min: goal.need,
      // Rien ne compte tant que la tranche de l'appeau n'est pas atteinte.
      note: appeau.available
        ? undefined
        : i18n.global.t('components.quest.Progress.waitLevel', { level: appeau.current!.min }),
    }
  }

  /** Où en est une étape à quantité (« 4 sur 10 ») ; rien pour celles à faire une fois. */
  function stepProgress(id: string): StepProgress | null {
    if (store.done[id])
      return null
    const main = mainCounts[id]
    if (main) {
      const [value, min] = main()
      if (!min)
        return null
      return {
        value: Math.min(min, value),
        min,
      }
    }
    const step = questSeries.flatMap(s => s.steps).find(s => s.id === id)
    if (!step)
      return null
    if (step.stat.startsWith('appeau-'))
      return appeauProgress(step.stat)
    if (step.min <= 1)
      return null
    return {
      value: Math.min(step.min, Math.floor(stats.value[step.stat] ?? 0)),
      min: step.min,
    }
  }

  /** Lieux d'une étape qui en demande plusieurs différents (mini-jeux, badges, rois). */
  function stepPlaces(id: string): QuestPlace[] {
    const step = questSeries.flatMap(s => s.steps).find(s => s.id === id)
    if (!step || store.done[id])
      return []
    if (step.stat === 'kings')
      return savageQuestZones.map(z => ({ zone: z.id, done: !!progress.kingsDefeated[z.id] }))
    if (step.stat !== 'arcade' && step.stat !== 'badge')
      return []
    const poi = step.stat === 'arcade'
      ? 'minigame'
      : 'arena'
    return zonesData
      // Seules quatre arènes délivrent un badge, même si d'autres villages ont le bâtiment.
      .filter(z => z.type === 'village' && (poi === 'arena'
        ? !!getArenaByZoneId(z.id)
        : Object.values(z.pois).some(p => p.type === poi)))
      .map(z => ({
        zone: z.id,
        done: poi === 'minigame'
          ? (miniGame.winsByZone[z.id] ?? 0) > 0
          : !!player.arenaBadges[getArenaByZoneId(z.id)?.id ?? ''],
      }))
  }

  /** Le prochain lieu à faire, d'abord parmi ceux où le joueur peut aller. */
  function nextPlace(id: string): QuestPlace | undefined {
    const rest = stepPlaces(id).filter(p => !p.done)
    return rest.find(p => isZoneReachable({ id: p.zone })) ?? rest[0]
  }

  /** Le roi à aller voir : celui qui attend son premier combat, sinon une revanche. */
  function kingTarget(): QuestTarget | undefined {
    const open = savageQuestZones.filter(z => isZoneReachable(z) && progress.canFightKing(z.id))
    const fresh = open.find(z => !progress.isKingDefeated(z.id))
    if (fresh)
      return { kind: 'zone', zone: fresh.id, king: true }
    // La zone où l'on est, sinon la revanche la plus facile.
    const beaten = savageQuestZones.filter(z => isZoneReachable(z) && progress.isKingDefeated(z.id))
    const best = beaten.find(z => z.id === zone.currentId)
      ?? beaten.toSorted((a, b) => progress.getRematches(a.id) - progress.getRematches(b.id))[0]
    return best && {
      kind: 'zone',
      zone: best.id,
      king: true,
      rematch: true,
    }
  }

  /** L'épreuve d'appeau en cours demande-t-elle cette étape, et un roi ? */
  function isKingTrial(stat: string) {
    return appeau.goal?.counter === 'kings' && stat === `appeau-${appeau.tier + 1}-${appeau.step + 1}`
  }

  /** Destination de « Y aller » pour une étape de série : pour plusieurs lieux, le prochain à faire. */
  function targetOf(step: SeriesStep): QuestTarget | undefined {
    if (isKingTrial(step.stat))
      return kingTarget()
    const next = nextPlace(step.id)
    if (!next)
      return step.target
    if (step.stat === 'kings')
      return { kind: 'zone', zone: next.zone, king: true }
    return {
      kind: 'poi',
      poi: step.stat === 'badge'
        ? 'arena'
        : 'minigame',
      zone: next.zone,
    }
  }

  function facts(): QuestFacts {
    // Le PC est lu par l'état brut : créer son store ici déclencherait ses livraisons.
    const bar = (getActivePinia()?.state.value.bar ?? {}) as { mailRead?: Record<string, boolean>, answers?: Record<string, unknown> }
    return {
      kings: progress.kingsDefeated,
      badges: player.arenaBadges,
      currentZone: zone.currentId,
      owned: owned.value,
      labUnlocked: laboratory.isUnlocked,
      anomaly: anomaly.active,
      bossDefeated: anomaly.bossDefeated,
      croa: resistance.croaUnlocked,
      belt: resistance.beltUnlocked,
      resistance: resistance.reached.length > 0,
      tallies: achievements.counters.tallies,
      implants: factory.totalLevels,
      donated: emmosuce.donatedItems,
      wagered: casino.totalWagered,
      pcWins: Object.values(pcGames.wins).reduce<number>((sum, n) => sum + (n ?? 0), 0),
      minigameWins: miniGame.wins,
      mails: Object.values(bar.mailRead ?? {}).filter(Boolean).length,
      replies: Object.keys(bar.answers ?? {}).length,
      expeditions: achievements.counters.tallies.expedition ?? 0,
      shares: etron.shares,
      multiExp: multiExp.unlocked && multiExp.receivers.length > 0,
      stats: stats.value,
    }
  }

  const satisfied = computed(() => satisfiedQuests(facts(), store.done))

  const chapters = computed(() => visibleChapters(anomaly.active, anomaly.finalAvailable))
  const current = computed(() => currentStep(store.done, anomaly.active, {
    level: dex.highestLevel,
    limit: player.captureLevelCap,
  }, anomaly.finalAvailable))

  const booksDone = computed(() => zoneBooks.filter(b => bookStamps.every(s => store.done[bookStampId(b.zone, s)])))
  const arcVisible = computed(() => isZoneReachable({ id: ARC_VILLAGE }) || !!store.done[arcSteps[0]])
  const arcStep = computed(() => nextArcStep(store.done))

  /* Quêtes du jour */
  const poiOpen = (poi: PoiTarget) => !blockedByLevel(poi)

  function dailyContext(): DailyContext {
    const wild = savageQuestZones.filter(z => isZoneReachable(z))
    const eggBox = useEggBoxStore()
    const eggTypes = Object.entries(eggBox.eggs)
      .filter(([, n]) => (n ?? 0) > 0)
      .map(([id]) => eggTypeMap[id as keyof typeof eggTypeMap])
    return {
      types: [
        ...new Set(wild.flatMap(z => (z.shlagemons ?? [])
          .filter(m => m.speciality !== 'legendary')
          .map(m => m.types[0].id))),
      ],
      zones: wild.map(z => z.id),
      beaten: wild.filter(z => progress.isKingDefeated(z.id)).map(z => z.id),
      anomaly: anomaly.active,
      arena: Object.values(player.arenaBadges).some(Boolean) && poiOpen('arena'),
      hatch: eggBox.unlocked && poiOpen('poulailler'),
      eggTypes,
      inn: poiOpen('restHome'),
      villageGame: poiOpen('minigame'),
      pcGame: poiOpen('bar'),
      casino: poiOpen('casino'),
      expedition: laboratory.isUnlocked,
    }
  }

  /** Les villages qui repassent au camp des fascistes, un par jour. */
  function relapseVillages(now: number) {
    const back = useVillageFStore().relapse(now)
    if (!back.length)
      return
    const { t } = i18n.global
    const towns = back.map(id => t(`components.panel.VillageF.tab.${id}`)).join(', ')
    toast(t('components.quest.Retake.fell', { towns }, back.length), { category: 'achievement', level: 1 })
  }

  /**
   * Nouveau tirage au changement de jour. Une horloge reculée ne redonne rien ;
   * les récompenses oubliées la veille sont distribuées avant.
   */
  function refreshDaily(now = Date.now()) {
    relapseVillages(now)
    const today = dayKey(now)
    if (!dex.shlagemons.length || (store.daily && store.daily.day >= today))
      return
    const quests = drawDaily(dailyContext())
    if (!quests.length)
      return
    claim(dailyClaimable(store.daily))
    store.setDaily(today, quests)
  }

  function rerollDaily(index: number) {
    if (!store.daily || store.daily.rerolled)
      return
    const quest = drawReplacement(store.daily.quests, dailyContext())
    if (quest)
      store.rerollDaily(index, quest)
  }

  /** Où aller pour une quête du jour (rien pour celles qui se font partout). */
  function dailyTarget(key: string, param?: string): QuestTarget | undefined {
    if (key === 'zone')
      return { kind: 'zone', zone: param! }
    if (key === 'rematch') {
      return {
        kind: 'zone',
        zone: param!,
        king: true,
        rematch: true,
      }
    }
    if (key === 'type') {
      const zones = savageQuestZones.filter(z => isZoneReachable(z)
        && z.shlagemons?.some(m => m.types[0].id === param))
      const best = zones.find(z => z.id === zone.currentId) ?? zones.at(-1)
      return best && { kind: 'zone', zone: best.id }
    }
    const poi = ({
      arena: 'arena',
      hatch: 'poulailler',
      rest: 'restHome',
      villagegame: 'minigame',
      pcgame: 'bar',
      blackjack: 'casino',
      expedition: 'laboratory',
    } as Partial<Record<string, PoiTarget>>)[key]
    return poi && { kind: 'poi', poi }
  }

  function rewardOf(id: string): QuestReward | null {
    if (id.startsWith('daily:')) {
      return {
        box: id === 'daily:all'
          ? 'rare'
          : 'normal',
      }
    }
    if (id.startsWith('chapter:')) {
      const chapter = chapters.value.find(c => `chapter:${c.id}` === id)
      return chapter
        ? { box: chapter.box }
        : null
    }
    if (id === arcSteps[3])
      return { box: 'rare' }
    if (id.startsWith('arc:')) {
      return {
        dollars: gold(ARC_LEVEL, 5),
        box: 'normal',
      }
    }
    if (id.startsWith('series:')) {
      const series = questSeries.find(s => s.steps.some(step => step.id === id))
      return series
        ? {
            dollars: gold(series.level, 8),
            box: 'normal',
            item: series.steps.at(-1)!.id === id
              ? series.prize
              : undefined,
          }
        : null
    }
    const discovery = discoveries.find(d => d.id === id)
    if (discovery) {
      return {
        dollars: gold(discovery.level, 5),
        box: 'normal',
      }
    }
    const step = chapters.value.flatMap(c => c.steps).find(s => s.id === id)
    if (!step)
      return null
    if (chapters.value.some(c => c.anomaly && c.steps.includes(step)))
      return { shlagpur: 100, box: 'normal' }
    return {
      box: 'normal',
      dollars: gold(step.level, 8),
      balls: {
        id: ballFor(step.level),
        qty: 3,
      },
    }
  }

  function gold(level: number, wins: number) {
    return Math.max(20, Math.round(dollarsPerWin(level) * wins))
  }

  function ballFor(level: number) {
    if (level <= 20)
      return 'shlageball'
    return level <= 55
      ? 'super-shlageball'
      : 'hyper-shlageball'
  }

  /** Étapes faites (et chapitres finis) dont la récompense attend. */
  const claimable = computed(() => {
    const ids = [
      ...chapters.value.flatMap(c => c.steps.map(s => s.id)),
      ...discoveries.map(d => d.id),
      ...arcSteps,
      ...questSeries.flatMap(s => s.steps.map(step => step.id)),
    ].filter(id => store.done[id])
    ids.push(...dailyClaimable(store.daily))
    ids.push(...chapters.value.filter(c => chapterComplete(c, store.done)).map(c => `chapter:${c.id}`))
    return ids.filter(id => !store.claimed[id])
  })

  /** Récompenses à aller chercher, quêtes et succès confondus : la pastille des onglets. */
  const rewardCount = computed(() => claimable.value.length + festival.claimable.value + achievements.claimableList.length)

  function claim(ids: readonly string[]) {
    const pending = ids.filter(id => claimable.value.includes(id))
    if (!pending.length)
      return
    const rewards = pending.map(rewardOf)
    store.markClaimed(pending)
    const game = useGameStore()
    const inventory = useInventoryStore()
    const lootBox = useLootBoxStore()
    pending.forEach((id, i) => {
      const reward = rewards[i]
      if (!reward)
        return
      if (reward.dollars)
        game.addShlagidolar(reward.dollars)
      if (reward.shlagpur)
        game.addShlagpur(reward.shlagpur)
      if (reward.balls)
        inventory.add(reward.balls.id, reward.balls.qty)
      if (reward.item)
        inventory.add(reward.item, 1, { toast: true })
      // Les identifiants du jour reviennent chaque jour : la clé porte la date.
      if (reward.box) {
        lootBox.grant(reward.box, 'quest', id.startsWith('daily:')
          ? `quest:${id}:${store.daily?.day}`
          : `quest:${id}`)
      }
    })
    const { t } = i18n.global
    toast.success(t('components.quest.Panel.claimed', { n: pending.length }, pending.length), { category: 'achievement', level: 0, pop: true })
  }

  /**
   * Les quêtes réclamées (ou validées d'office) avant les petites boîtes en
   * reçoivent une, une seule fois. Chapitres et fin d'arc avaient déjà la leur.
   */
  function grantOwedBoxes() {
    if (store.smallBoxes)
      return
    store.smallBoxes = true
    const lootBox = useLootBoxStore()
    let n = 0
    for (const id of Object.keys(store.claimed)) {
      const box = id.startsWith('chapter:') || id === arcSteps[3]
        ? undefined
        : rewardOf(id)?.box
      if (box && lootBox.grant(box, 'quest', `quest:${id}`, true))
        n++
    }
    if (!n)
      return
    toast(i18n.global.t('components.quest.Panel.owedBoxes', { n }, n), {
      category: 'money',
      level: 1,
      action: openAction('lootbox'),
    })
  }

  /** Relit la sauvegarde. La première fois, l'acquis est validé sans récompense. */
  function record() {
    const first = !store.initialised
    // Le jour d'après le choix, repasser à l'auberge clôt l'arc.
    const ids = [...satisfied.value]
    // Une sieste d'Ondéjeune notée prouve aussi la découverte de l'auberge.
    if (store.done[arcSteps[0]])
      ids.push('discover:rest')
    if (store.done[arcSteps[2]] && store.arcChoiceDay !== dayKey(Date.now()) && zone.currentId === ARC_VILLAGE)
      ids.push(arcSteps[3])
    const fresh = store.record(ids)
    if (!first) {
      announceSecrets(fresh)
      return
    }
    store.initialised = true
    if (!fresh.length)
      return
    store.markClaimed(claimable.value)
    const { t } = i18n.global
    toast(t('components.quest.Panel.catchUp', { n: fresh.length }, fresh.length), {
      category: 'achievement',
      level: 1,
      action: openAction('achievements'),
    })
  }

  /** Une quête cachée qui se révèle le dit, sinon personne ne la voit passer. */
  function announceSecrets(fresh: readonly string[]) {
    const { t } = i18n.global
    for (const series of questSeries) {
      if (!series.secret || !fresh.includes(series.steps[0].id))
        continue
      toast(t('components.quest.Panel.secretFound', {
        title: t(`data.questSeries.${series.id}.title`),
      }), {
        category: 'achievement',
        level: 1,
        action: openAction('achievements'),
      })
    }
  }

  function scan() {
    record()
    grantOwedBoxes()
  }

  function actionFor(target: QuestTarget | undefined) {
    if (!target)
      return undefined
    if (target.kind === 'zone')
      return travelToZoneAction(target.zone)
    if (target.kind === 'poi') {
      return target.zone
        ? travelToZoneAction(target.zone)
        : nearestTravelAction(target.poi as NotificationPoi)
    }
    return undefined
  }

  /** Raison (traduite) pour laquelle « Y aller » est impossible, sinon `undefined`. */
  function blockedReason(target: QuestTarget | undefined): string | undefined {
    const action = actionFor(target)
    return action?.kind === 'travel' && zone.currentId !== action.zoneId
      ? actionBlockedReason(action)
      : undefined
  }

  /** Le joueur est déjà là où « Y aller » le mènerait. */
  function isHere(target: QuestTarget | undefined, king = false): boolean {
    const panel = useMainPanelStore()
    if (appLock(target))
      return false
    if (target?.kind === 'villageF')
      return panel.current === 'villageF'
    if (target?.kind === 'poi') {
      const village = zonesData.find(z => z.id === zone.currentId)
      return (!target.zone || target.zone === zone.currentId)
        && panel.current === PANEL_OF[target.poi]
        && village?.type === 'village'
        && Object.values(village.pois).some(p => p.type === target.poi)
    }
    if (target?.kind !== 'zone' || target.zone !== zone.currentId || panel.isActivity || panel.current === 'villageF')
      return false
    // Un roi prêt à être défié : « Y aller » ouvre encore son dialogue.
    return !king
      || panel.current === 'trainerBattle'
      || !progress.canFightKing(target.zone as SavageZoneId)
      || (progress.isKingDefeated(target.zone as SavageZoneId) && !target.rematch)
  }

  /** Duel en cours : partir ferait perdre quelque chose. */
  function inFight() {
    return useArenaStore().inBattle
      || (useMainPanelStore().current === 'trainerBattle' && useQuestDetailStore().trainerStage !== 'before')
  }

  /** Raison de griser « Y aller » ; un combat en cours n'en est pas une, il se confirme. */
  function goBlockedReason(target: QuestTarget | undefined): string | undefined {
    const locked = appLock(target)
    if (locked)
      return locked
    const panel = useMainPanelStore()
    // Dans une activité, le départ la quitte : seule une zone fermée bloque.
    if (panel.isActivity && !inFight()) {
      const action = actionFor(target)
      return action?.kind === 'travel' && !isZoneReachable({ id: action.zoneId })
        ? i18n.global.t('stores.notifications.blocked.zoneUnreachable')
        : undefined
    }
    // Victoire de dresseur à encaisser : on ne part pas avant.
    const uncollected = panel.current === 'trainerBattle' && useQuestDetailStore().trainerStage === 'after'
    if (uncollected || (!inFight() && panel.current !== 'trainerBattle'))
      return blockedReason(target)
    const action = actionFor(target)
    return action?.kind === 'travel' && !isZoneReachable({ id: action.zoneId })
      ? i18n.global.t('stores.notifications.blocked.zoneUnreachable')
      : undefined
  }

  function openPlace(poi: PoiTarget) {
    const panel = useMainPanelStore()
    if (poi === 'minigame') {
      const village = zonesData.find(z => z.id === zone.currentId)
      const game = village?.type === 'village'
        ? Object.values(village.pois).find(p => p.type === 'minigame')?.miniGame
        : undefined
      if (!game)
        return
      miniGame.select(game)
    }
    const show: Record<PoiTarget, () => void> = {
      // L'arène s'ouvre comme depuis le village, badge précédent compris.
      arena: () => {
        const data = getArenaByZoneId(zone.currentId)
        if (!data || (data.requiredBadgeId && !player.hasBadge(data.requiredBadgeId)))
          return
        useArenaStore().open(data, zone.currentId)
        useDialogStore().resetArenaDialogs()
        panel.showArena()
      },
      bar: panel.showBar,
      breeding: panel.showBreeding,
      casino: panel.showCasino,
      couch: panel.showCouch,
      dojo: panel.showDojo,
      emmosuce: panel.showEmmosuce,
      factory: panel.showFactory,
      laboratory: panel.showLaboratory,
      minigame: panel.showMiniGame,
      nightclub: panel.showNightclub,
      palombiere: panel.showPalombiere,
      poulailler: panel.showPoulailler,
      restHome: panel.showRestHome,
      shop: panel.showShop,
      workbench: panel.showWorkbench,
    }
    show[poi]()
  }

  /** Sort du lieu affiché (comme le bouton « Village »), puis part ou ouvre le bâtiment. */
  async function depart(target: QuestTarget, king: boolean) {
    const panel = useMainPanelStore()
    if (target.kind === 'villageF') {
      panel.showVillageF()
      return
    }
    if (panel.isActivity) {
      const exit = useVillageExitStore().exit
      if (exit)
        exit()
      else
        panel.reset()
    }
    else if (panel.current === 'trainerBattle') {
      panel.reset()
    }
    // Les écrans quittés rendent leurs verrous en se démontant (glissement compris sur mobile).
    for (let i = 0; i < 20 && (panel.isActivity || lock.areZonesLocked); i++)
      await new Promise(resolve => setTimeout(resolve, 50))
    const action = actionFor(target)
    if (action?.kind !== 'travel')
      return
    if (action.zoneId === zone.currentId && target.kind === 'poi') {
      openPlace(target.poi)
      return
    }
    // Depuis l'île, on reprend d'abord le bateau jusqu'à la zone visée.
    if (panel.current === 'villageF')
      panel.leaveVillageF(action.zoneId)
    useKingShortcutStore().goTo(action.zoneId, {
      king,
      rematch: target.kind === 'zone' && target.rematch,
    })
  }

  function go(target: QuestTarget | undefined, king = false) {
    if (!target || isHere(target, king) || goBlockedReason(target))
      return
    if (target.kind === 'missing') {
      useDexMissingModalStore().open()
      return
    }
    if (target.kind === 'multiExp') {
      useMultiExpModalStore().open()
      return
    }
    useLayoutStore().backToGame()
    const leave = () => void depart(target, king)
    const panel = useMainPanelStore()
    if (panel.current === 'trainerBattle' && inFight())
      useQuestDetailStore().leaving = leave
    // Partie ou duel en cours : la confirmation habituelle du lieu s'affiche.
    else
      useVillageExitStore().request(leave)
  }

  function goStep(step: QuestStep) {
    go(step.target, step.target?.kind === 'zone' && !!step.target.king)
  }

  /** « Paint arrive avec Clitoland » : la cible demande une application pas encore là. */
  function appLock(target: QuestTarget | undefined) {
    return target?.kind === 'poi'
      ? pcApps.lockedReason(target.app)
      : undefined
  }

  function start() {
    // Avant les quêtes : elles lisent les applications ouvertes.
    pcApps.start()
    watch(
      () => [
        satisfied.value.join(),
        zone.currentId,
        // Une nouvelle partie n'a son Shlagémon qu'après ce premier passage.
        dex.shlagemons.length > 0,
      ] as const,
      () => {
        scan()
        refreshDaily()
      },
      { immediate: true },
    )
    useIntervalFn(() => refreshDaily(), 30_000)
  }

  /** Les trois tampons d'un carnet de zone. */
  function stampsOf(zoneId: string) {
    const book = zoneBooks.find(b => b.zone === zoneId)
    if (!book)
      return []
    return bookStamps.map(stamp => ({
      stamp,
      done: !!store.done[bookStampId(book.zone, stamp)],
      label: i18n.global.t(`components.quest.Panel.stamps.${stamp}`, {
        n: book.species.filter(id => ownsSpecies(owned.value, id)).length,
        total: book.species.length,
      }),
    }))
  }

  const zoneName = (id?: string) => zonesData.find(z => z.id === id)?.name

  function stepText(step: QuestStep) {
    const name = zoneName(step.zone)
    return i18n.global.t(step.label, {
      zone: name
        ? i18n.global.t(name)
        : '',
    })
  }

  /** Zone où se joue l'étape en cours : c'est elle qui porte le drapeau sur la carte. */
  const questZone = computed(() => {
    const step = current.value?.step
    if (!step)
      return undefined
    if (step.zone)
      return step.zone
    const action = actionFor(step.target)
    return action?.kind === 'travel'
      ? action.zoneId
      : undefined
  })

  /** Les découvertes qu'un village permet de faire. */
  function discoveriesAt(zoneId: string) {
    const info = zonesData.find(z => z.id === zoneId)
    const pois: string[] = info?.type === 'village'
      ? Object.values(info.pois).map(p => p.type)
      : []
    return discoveries.filter(d => d.target.kind === 'poi' && pois.includes(d.target.poi))
  }

  /** Les quêtes qui se jouent dans une zone ouverte. */
  function zoneQuests(zoneId: string): ZoneQuest[] {
    const { t } = i18n.global
    const out: ZoneQuest[] = []
    const info = zonesData.find(z => z.id === zoneId)
    if (!info)
      return out
    const pois: string[] = info.type === 'village'
      ? Object.values(info.pois).map(p => p.type)
      : []
    const chapter = current.value?.chapter
    if (chapter) {
      // L'étape en cours suit le drapeau ; les autres, leur zone ou leur bâtiment.
      const isHere = (step: QuestStep) => {
        if (step === current.value?.step)
          return questZone.value === zoneId
        if (step.zone)
          return step.zone === zoneId
        return step.target?.kind === 'poi' && pois.includes(step.target.poi)
      }
      const here = chapter.steps.filter(s => !store.done[s.id] && isHere(s))
      for (const step of here) {
        out.push({
          id: `main:${chapter.id}`,
          kind: 'main',
          title: stepText(step),
          detail: t(`data.quests.chapter.${chapter.id}.title`),
        })
      }
    }
    const stamps = stampsOf(zoneId)
    const stamped = stamps.filter(s => s.done).length
    if (stamps.length && stamped < stamps.length) {
      out.push({
        id: `book:${zoneId}`,
        kind: 'book',
        title: t('components.quest.Panel.book'),
        detail: t('components.quest.Panel.stampCount', { n: stamped, total: stamps.length }),
      })
    }
    // Un village peut en proposer beaucoup : une seule ligne, le détail est dans la modale.
    const found = placeQuests(zoneId)
    const total = found.discoveries.length + found.series.length
    if (total > 1) {
      out.push({
        id: `place:${zoneId}`,
        kind: 'series',
        title: t('components.quest.Panel.questsHere', { n: total }),
        count: total,
        detail: t('components.quest.Panel.side'),
      })
    }
    else if (found.series.length) {
      const [{ series, count }] = found.series
      out.push({
        id: `series:${series.id}`,
        kind: 'series',
        title: seriesText(series.id, count + 1, 'title'),
        detail: t(`data.questSeries.${series.id}.title`),
      })
    }
    else if (found.discoveries.length) {
      const [d] = found.discoveries
      out.push({
        id: d.id,
        kind: 'discovery',
        title: t(`data.quests.discovery.${d.id.split(':')[1]}.title`),
        detail: t('components.quest.Panel.discovery'),
      })
    }
    if (zoneId === ARC_VILLAGE && arcVisible.value && arcStep.value < arcSteps.length) {
      out.push({
        id: 'arc',
        kind: 'arc',
        title: t(`data.quests.arc.${arcStep.value + 1}.title`),
        detail: t('components.quest.Panel.arc.title'),
      })
    }
    return out
  }

  /** Avancement d'une série : étapes faites, étape en cours, proposée ou non. */
  function seriesState(id: string) {
    const full = questSeries.find(s => s.id === id)!
    // La suite des appeaux s'arrête au niveau 100 tant que l'anomalie est secrète.
    const series = id === 'appeaux'
      ? {
          ...full,
          steps: full.steps.slice(0, appeau.total * APPEAU_STEPS),
        }
      : full
    const count = series.steps.filter(s => store.done[s.id]).length
    return {
      series,
      count,
      total: series.steps.length,
      step: series.steps[count],
      open: (!series.anomaly || anomaly.active)
        && (!series.island || useVillageFStore().arrived)
        && (!series.bottle || useVillageFStore().found || useVillageFStore().bottle >= VF_BOTTLE_WINS)
        && (count > 0 || (!series.secret && dex.highestLevel >= series.level)),
    }
  }

  /** Les séries proposées : en cours d'abord, finies à la fin. */
  const seriesList = computed(() => questSeries
    .map(s => seriesState(s.id))
    .filter(s => s.open)
    .sort((a, b) => Number(!a.step) - Number(!b.step)))

  /** Libellé d'une étape de série (`n` à partir de 1) ou sa réplique. */
  function seriesText(id: string, n: number, what: 'title' | 'line' | 'hint') {
    return i18n.global.t(`data.questSeries.${id}.steps.${n}.${what}`)
  }

  /** Indication d'une étape : pour un roi, la zone où le trouver. */
  function seriesHint(id: string, n: number): string {
    const hint = seriesText(id, n, 'hint')
    const step = questSeries.find(s => s.id === id)?.steps[n - 1]
    const target = step && (isKingTrial(step.stat) || step.stat === 'kings')
      ? targetOf(step)
      : undefined
    return target?.kind === 'zone'
      ? `${hint} ${i18n.global.t('components.quest.Progress.kingAt', {
        zone: i18n.global.t(zoneName(target.zone) ?? ''),
      })}`
      : hint
  }

  /** Découvertes et étapes de série qui se font dans ce village. */
  /**
   * Ce que la carte signale : le nombre de quêtes de chaque lieu ouvert (les
   * carnets, présents partout, ne comptent pas) et le lieu de la principale.
   */
  const mapQuests = computed(() => {
    const counts: Record<string, number> = {}
    for (const z of zonesData) {
      if (!isZoneReachable(z))
        continue
      const n = zoneQuests(z.id).reduce((sum, q) => sum + (q.kind === 'book'
        ? 0
        : q.count ?? 1), 0)
      if (n)
        counts[z.id] = n
    }
    return { counts, main: questZone.value }
  })

  function placeQuests(zoneId: string) {
    const info = zonesData.find(z => z.id === zoneId)
    const pois: string[] = info?.type === 'village'
      ? Object.values(info.pois).map(p => p.type)
      : []
    return {
      discoveries: discoveriesAt(zoneId).filter(d => !store.done[d.id]),
      // Une quête à plusieurs lieux se signale au prochain à faire.
      series: seriesList.value.filter(({ step }) => {
        const target = step && targetOf(step)
        return target?.kind === 'poi'
          ? !appLock(target) && pois.includes(target.poi) && (!target.zone || target.zone === zoneId)
          : target?.kind === 'zone' && target.zone === zoneId
      }),
    }
  }

  function openDetail(id: string) {
    useQuestDetailStore().open(id)
  }

  /** Le bâtiment n'est pas encore à portée du joueur. */
  function blockedByLevel(poi: string): boolean {
    const action = nearestTravelAction(poi as NotificationPoi)
    return !action || action.kind !== 'travel' || !isZoneReachable({ id: action.zoneId })
  }

  return {
    dailyTarget,
    refreshDaily,
    rerollDaily,
    stampsOf,
    stepText,
    questZone,
    mapQuests,
    zoneQuests,
    discoveriesAt,
    seriesState,
    seriesList,
    seriesText,
    seriesHint,
    kingTarget,
    placeQuests,
    openDetail,
    blockedByLevel,
    store,
    chapters,
    current,
    booksDone,
    arcVisible,
    arcStep,
    claimable,
    zoneName,
    rewardOf,
    stepProgress,
    rewardCount,
    stepPlaces,
    nextPlace,
    targetOf,
    claim,
    scan,
    start,
    go,
    goStep,
    blockedReason,
    isHere,
    goBlockedReason,
  }
})
