import type { GeneStat } from '~/utils/genes'
import { defineStore } from 'pinia'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { notifyAchievement } from '~/stores/achievements'
import { applyCurrentStats, applyStats } from '~/utils/dexFactory'
import { DOJO_GENE_DURATION_MS, DOJO_POINT_DURATION_MS, dojoCost, dojoGeneCost, dojoSparringCost, isRetouchReady } from '~/utils/dojo'
import { GENE_SPREAD } from '~/utils/genes'
import { liberationFactor } from '~/utils/liberation'
import { travelAction } from '~/utils/notificationActions'
import { useWildLevelStore } from './wildLevel'

/**
 * Parameters for a dojo training job.
 */
export interface DojoTrainingJob {
  readonly monId: string
  readonly startedAt: number
  readonly endsAt: number
  readonly fromRarity: number
  readonly points: number
  readonly targetRarity: number
  readonly paid: number
  /** Retouche du tirage : la stat qui gagne 1 %. */
  readonly gene?: GeneStat
  /** Current status of the training job. */
  status: 'running' | 'completed'
}

/**
 * Prix total d'un entraînement (voir `~/utils/dojo`).
 *
 * @param rarity Rareté avant l'entraînement.
 * @param points Points de rareté visés.
 * @param highestWildLevel Niveau max de la meilleure zone sauvage débloquée.
 */
export function dojoTrainingCost(rarity: number, points: number, highestWildLevel?: number): number {
  return dojoCost(rarity, points, highestWildLevel)
}

interface HydratedDojoStore {
  byMonId: Record<string, DojoTrainingJob | undefined>
  completeIfDue: (id: string) => boolean
  notifyCompleted: () => void
}

export const useDojoStore = defineStore('dojo', () => {
  const byMonId = ref<Record<string, DojoTrainingJob | undefined>>({})
  const game = useGameStore()
  const dex = useShlagedexStore()
  const anomaly = useAnomalyStore()
  const wildLevel = useWildLevelStore()

  /** Prix d'un entraînement, selon la meilleure zone débloquée. */
  function costFor(rarity: number, points: number): number {
    const cost = rarity >= anomaly.maxRarity
      ? dojoSparringCost(wildLevel.highestWildLevel)
      : dojoCost(rarity, points, wildLevel.highestWildLevel, anomaly.maxRarity)
    return Math.ceil(cost * liberationFactor('dojo'))
  }
  /** Current timestamp used to compute progress for running jobs. */
  const now = ref<number>(Date.now())

  function notifyCompleted() {
    now.value = Date.now()
    for (const id of Object.keys(byMonId.value)) {
      if (completeIfDue(id)) {
        toast.success(i18n.global.t('components.panel.Dojo.toast.finished'), {
          category: 'breeding',
          level: 2,
          action: travelAction('dojo'),
        })
      }
    }
  }

  useIntervalFn(() => {
    notifyCompleted()
  }, 1000)

  function getJob(monId: string): DojoTrainingJob | null {
    return byMonId.value[monId] ?? null
  }

  function isTraining(monId: string): boolean {
    return Boolean(byMonId.value[monId])
  }

  function remainingMs(monId: string): number {
    const job = byMonId.value[monId]
    if (!job)
      return 0
    return Math.max(0, job.endsAt - now.value)
  }

  function progressRatio(monId: string): number {
    const job = byMonId.value[monId]
    if (!job)
      return 0
    const total = job.endsAt - job.startedAt
    return total > 0
      ? 1 - Math.max(0, job.endsAt - now.value) / total
      : 1
  }

  /**
   * Lance un entraînement. À la rareté maximale, c'est une séance pour la forme :
   * zéro point, une minute, mais elle compte pour les missions.
   */
  function startTraining(monId: string, fromRarity: number, points: number) {
    const sparring = fromRarity >= anomaly.maxRarity
    if (points < 1 && !sparring)
      return { ok: false as const, reason: 'invalid_points' as const }
    if (isTraining(monId))
      return { ok: false as const, reason: 'already_training' as const }
    const capped = sparring
      ? 0
      : Math.min(points, anomaly.maxRarity - fromRarity)
    const cost = costFor(fromRarity, capped)
    if (game.shlagidolar < cost)
      return { ok: false as const, reason: 'insufficient_funds' as const }
    begin({
      monId,
      fromRarity,
      points: capped,
      targetRarity: sparring
        ? fromRarity
        : Math.min(anomaly.maxRarity, fromRarity + capped),
      paid: cost,
    }, Math.max(1, capped) * DOJO_POINT_DURATION_MS)
    return { ok: true as const }
  }

  /** Prix d'un point de tirage. */
  function geneCost(): number {
    return dojoGeneCost(wildLevel.highestWildLevel)
  }

  /** Lance une retouche du tirage sur un Shlagémon fini. */
  function startRetouch(monId: string, gene: GeneStat) {
    const mon = dex.shlagemons.find(m => m.id === monId)
    if (!mon || !isRetouchReady(mon) || (mon.genes?.[gene] ?? 0) >= GENE_SPREAD)
      return { ok: false as const, reason: 'invalid_points' as const }
    if (isTraining(monId))
      return { ok: false as const, reason: 'already_training' as const }
    const cost = geneCost()
    if (game.shlagidolar < cost)
      return { ok: false as const, reason: 'insufficient_funds' as const }
    begin({
      monId,
      fromRarity: mon.rarity,
      points: 0,
      targetRarity: mon.rarity,
      paid: cost,
      gene,
    }, DOJO_GENE_DURATION_MS)
    return { ok: true as const }
  }

  /** Paie, occupe le Shlagémon et inscrit l'entraînement. */
  function begin(job: Omit<DojoTrainingJob, 'startedAt' | 'endsAt' | 'status'>, durationMs: number) {
    game.addShlagidolar(-job.paid, { source: 'care' })
    const startedAt = Date.now()
    now.value = startedAt
    byMonId.value[job.monId] = {
      ...job,
      startedAt,
      endsAt: startedAt + durationMs,
      status: 'running',
    }
    dex.setBusy(job.monId, true)
    useQuestsStore().note('dojo')
    toast.success(i18n.global.t('components.panel.Dojo.toast.started'), { category: 'breeding', level: 0, pop: true })
  }

  function completeIfDue(monId: string): boolean {
    const job = byMonId.value[monId]
    if (!job || job.status !== 'running')
      return false
    if (now.value < job.endsAt)
      return false
    job.status = 'completed'
    return true
  }

  function collect(monId: string): boolean {
    const job = byMonId.value[monId]
    if (!job || job.status !== 'completed')
      return false
    const mon = dex.shlagemons.find(m => m.id === monId)
    // Une séance pour la forme ne touche à rien : la rareté peut dépasser le
    // plafond du moment (gagnée pendant l'anomalie).
    if (mon && job.gene) {
      const genes = mon.genes ?? { hp: 0, attack: 0, defense: 0 }
      mon.genes = {
        ...genes,
        [job.gene]: Math.min(GENE_SPREAD, genes[job.gene] + 1),
      }
      applyStats(mon)
      applyCurrentStats(mon)
      mon.hpCurrent = dex.maxHp(mon)
    }
    else if (mon && job.points > 0) {
      mon.rarity = Math.min(anomaly.maxRarity, job.targetRarity)
      applyStats(mon)
      applyCurrentStats(mon)
      mon.hpCurrent = dex.maxHp(mon)
    }
    delete byMonId.value[monId]
    dex.setBusy(monId, false)
    notifyAchievement({ type: 'tally', key: 'dojo' })
    let outcome = 'sparred'
    if (job.gene)
      outcome = 'retouched'
    else if (job.points > 0)
      outcome = 'collected'
    toast.success(i18n.global.t(`components.panel.Dojo.toast.${outcome}`), { category: 'breeding', level: 0, pop: true })
    return true
  }

  function clearFinished(): void {
    for (const [id, job] of Object.entries(byMonId.value)) {
      if (job?.status === 'completed') {
        delete byMonId.value[id]
        dex.setBusy(id, false)
      }
    }
  }

  return {
    byMonId,
    costFor,
    getJob,
    isTraining,
    remainingMs,
    progressRatio,
    startTraining,
    geneCost,
    startRetouch,
    completeIfDue,
    collect,
    clearFinished,
    now,
    notifyCompleted,
  }
}, {
  persist: {
    pick: ['byMonId'],
    afterHydrate(ctx) {
      const store = ctx.store as HydratedDojoStore
      store.notifyCompleted()
    },
  },
})
