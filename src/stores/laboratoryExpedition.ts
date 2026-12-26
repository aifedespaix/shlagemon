import type { DexShlagemon } from '~/type/shlagemon'
import type { ExpeditionMission, ExpeditionMissionId, ExpeditionMode } from '~/utils/laboratoryExpedition'
import { defineStore } from 'pinia'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { notifyAchievement } from '~/stores/achievements'
import { useQuestsStore } from '~/stores/quests'
import { applyCurrentStats, applyStats, xpForLevel } from '~/utils/dexFactory'
import { ultraChancePercent } from '~/utils/evolutionVariants'
import { canDoResources, expeditionLevelGain, expeditionMissions, expeditionShlagpur, expeditionSlots, monProgress, monRarityGain, postMismatch, RESOURCE_MULTIPLIER } from '~/utils/laboratoryExpedition'
import { weeklyType } from '~/utils/laboratoryWeekly'
import { travelAction } from '~/utils/notificationActions'

export interface Expedition {
  id: string
  /** Un Shlagémon par poste, dans l'ordre des postes de la mission. */
  monIds: string[]
  mission: ExpeditionMissionId
  startedAt: number
  endsAt: number
  /** Un Shlagémon envoyé était du type de la semaine au départ. */
  weeklyMatch: boolean
  /** Absent dans les anciennes sauvegardes : progression. */
  mode?: ExpeditionMode
}

/** Retour en cours : les niveaux sont encore en train d'être gagnés. */
export interface ExpeditionReturn {
  id: string
  mission: ExpeditionMissionId
  /** Place qu'occupait la carte, pour qu'elle ne saute pas. */
  index: number
  mons: { id: string, from: number, to: number }[]
  done: boolean
}

/** Durée d'affichage des niveaux atteints avant que la carte disparaisse. */
const RETURN_HOLD_MS = 900
/** Nombre d'images sur lesquelles les niveaux sont répartis. */
const RETURN_STEPS = 30

/** Laisse le navigateur dessiner ; ne bloque pas si l'onglet est masqué. */
function nextFrame(): Promise<void> {
  if (typeof requestAnimationFrame !== 'function' || document.hidden)
    return Promise.resolve()
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 100)
    requestAnimationFrame(() => setTimeout(() => {
      clearTimeout(timer)
      resolve()
    }))
  })
}

/**
 * Expéditions d'équipe du Laboratoire : un Shlagémon part, revient avec des
 * Shlagpur et une boîte. Les vagues repoussées raccourcissent le trajet.
 */
export const useLaboratoryExpeditionStore = defineStore('laboratoryExpedition', () => {
  const dex = useShlagedexStore()
  const anomaly = useAnomalyStore()
  const expeditions = ref<Expedition[]>([])
  const now = ref(Date.now())
  const notified = new Set<string>()
  const returning = ref<ExpeditionReturn[]>([])

  const legendaryCount = computed(() => new Set(dex.shlagemons.filter(m => m.base.speciality === 'legendary').map(m => m.base.id)).size)
  const slots = computed(() => expeditionSlots(legendaryCount.value))
  const freeSlots = computed(() => Math.max(0, slots.value - expeditions.value.length))
  const readyCount = computed(() => expeditions.value.filter(e => e.endsAt <= now.value).length)

  function isReady(e: Expedition) {
    return e.endsAt <= now.value
  }

  function remainingMs(e: Expedition) {
    return Math.max(0, e.endsAt - now.value)
  }

  /** Le Shlagémon peut-il occuper ce poste (libre et conforme) ? */
  function canFill(missionId: ExpeditionMissionId, postIndex: number, monId: string): boolean {
    const post = expeditionMissions[missionId].posts[postIndex]
    const mon = dex.shlagemons.find(m => m.id === monId)
    return !!post && !!mon && !mon.busy && postMismatch(post, mon) === null
  }

  function start(missionId: ExpeditionMissionId, monIds: string[], mode: ExpeditionMode = 'progress'): boolean {
    const mission = expeditionMissions[missionId]
    if (!mission || freeSlots.value <= 0 || expeditions.value.some(e => e.mission === missionId) || monIds.length !== mission.posts.length || new Set(monIds).size !== monIds.length)
      return false
    if (!monIds.every((id, i) => canFill(missionId, i, id)))
      return false
    if (mode === 'resources' && !monIds.every(id => canDoResources(dex.shlagemons.find(m => m.id === id)!)))
      return false
    const at = Date.now()
    const week = weeklyType()
    expeditions.value.push({
      id: `${at.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      monIds: [...monIds],
      mission: missionId,
      startedAt: at,
      endsAt: at + mission.durationMs,
      mode,
      weeklyMatch: monIds.some(id => dex.shlagemons.find(m => m.id === id)?.base.types.some(t => t.id === week)),
    })
    monIds.forEach(id => dex.setBusy(id, true))
    now.value = at
    return true
  }

  /** Donne `n` niveaux d'un coup (plafond de niveau, XP bloquée et évolutions respectés). */
  async function gainLevels(mon: DexShlagemon, n: number) {
    const step = Math.max(1, Math.ceil(n / RETURN_STEPS))
    let gained = 0
    for (let i = 0; i < n; i++) {
      // Rend la main au navigateur pour que la progression se voie.
      if (i % step === 0)
        await nextFrame()
      if (mon.lvl >= anomaly.maxLevel)
        break
      // Sans le son de niveau : un seul à la fin, pas des dizaines d'un coup.
      const levels = await dex.gainXp(mon, Math.max(1, xpForLevel(mon.lvl) - mon.xp), undefined, undefined, undefined, true)
      if (levels <= 0)
        break
      gained += levels
    }
    if (gained)
      useAudioStore().playSynthSfx('levelUp')
  }

  /** Suit la montée en niveaux d'une équipe revenue, pour l'afficher. */
  function trackReturn(exp: Expedition, index: number, mission: ExpeditionMission) {
    const mons = exp.monIds.flatMap((id) => {
      const mon = dex.shlagemons.find(m => m.id === id)
      if (!mon)
        return []
      const levels = monProgress(mission, mon, { maxRarity: anomaly.maxRarity, maxLevel: anomaly.maxLevel }).levels
      return [
        { id, from: mon.lvl, to: mon.lvl + levels },
      ]
    })
    if (mons.every(m => m.to === m.from))
      return null
    returning.value.push({
      id: exp.id,
      mission: exp.mission,
      index,
      mons,
      done: false,
    })
    return returning.value.at(-1)!
  }

  /** XP (missions d'anomalie) et rareté garantie pour chacun des Shlagémons revenus. */
  function applyGrowth(monIds: string[], mission: ExpeditionMission) {
    let rarity = 0
    let mons = 0
    const ultra: DexShlagemon[] = []
    const leveling: Promise<void>[] = []
    const chance = anomaly.active
      ? ultraChancePercent(mission.durationMs)
      : 0
    for (const id of monIds) {
      const mon = dex.shlagemons.find(m => m.id === id)
      if (!mon)
        continue
      leveling.push(gainLevels(mon, expeditionLevelGain(mission)))
      // Coup critique : le Shlagémon revient ultra shiny.
      if (chance > 0 && !mon.isUltra && !mon.ultraUnlocked && Math.random() * 100 < chance) {
        mon.ultraUnlocked = true
        mon.isUltra = true
        ultra.push(mon)
      }
      const gain = monRarityGain(mission, mon, anomaly.maxRarity)
      if (gain > 0) {
        mon.rarity += gain
        applyStats(mon)
        applyCurrentStats(mon)
        rarity += gain
        mons++
      }
    }
    return {
      rarity,
      mons,
      ultra,
      done: Promise.all(leveling).then(() => {}),
    }
  }

  function collect(id: string) {
    const idx = expeditions.value.findIndex(e => e.id === id)
    if (idx === -1)
      return null
    const exp = expeditions.value[idx]
    if (!isReady(exp))
      return null
    const mission = expeditionMissions[exp.mission]
    const mode: ExpeditionMode = exp.mode ?? 'progress'
    // Avant la montée en niveaux, qui change les valeurs de départ.
    const card = mode === 'progress'
      ? trackReturn(exp, idx, mission)
      : null
    expeditions.value.splice(idx, 1)
    notified.delete(exp.id)
    notifyAchievement({ type: 'tally', key: 'expedition' })
    useQuestsStore().trackDaily({ kind: 'expedition' })
    const shlagpur = expeditionShlagpur(mission, exp.weeklyMatch) * (mode === 'resources'
      ? RESOURCE_MULTIPLIER
      : 1)
    useGameStore().addShlagpur(shlagpur)
    useLootBoxStore().grant(mission.box, 'laboratory')
    if (mode === 'resources')
      useLootBoxStore().grant(mission.box, 'laboratory')
    exp.monIds.forEach(id => dex.setBusy(id, false))
    const growth = mode === 'resources'
      ? {
          rarity: 0,
          mons: 0,
          ultra: [] as DexShlagemon[],
          done: Promise.resolve(),
        }
      : applyGrowth(exp.monIds, mission)
    if (card) {
      void growth.done.then(() => {
        card.done = true
        setTimeout(() => {
          returning.value = returning.value.filter(r => r.id !== card.id)
        }, RETURN_HOLD_MS)
      })
    }
    return {
      shlagpur,
      box: mission.box,
      growth,
      mode,
    }
  }

  /** Raccourcit toutes les expéditions en cours (vague repoussée). */
  function accelerate(ms: number) {
    expeditions.value.forEach((e) => {
      e.endsAt = Math.max(e.startedAt, e.endsAt - ms)
    })
  }

  function tick() {
    now.value = Date.now()
    const ready = expeditions.value.filter(e => isReady(e) && !notified.has(e.id))
    if (!ready.length)
      return
    ready.forEach(e => notified.add(e.id))
    toast.success(i18n.global.t('stores.laboratoryExpedition.ready', { count: ready.length }), {
      category: 'shlagemon',
      level: 2,
      action: travelAction('laboratory'),
    })
  }

  function reset() {
    expeditions.value = []
    returning.value = []
    notified.clear()
  }

  useIntervalFn(tick, 1000)

  return {
    expeditions,
    returning,
    now,
    slots,
    legendaryCount,
    freeSlots,
    canFill,
    readyCount,
    isReady,
    remainingMs,
    start,
    collect,
    accelerate,
    tick,
    reset,
  }
}, {
  persist: {
    pick: ['expeditions'],
    afterHydrate(ctx) {
      // Anciennes sauvegardes : { tier, monId } → { mission, monIds }.
      const legacy: Record<string, ExpeditionMissionId> = { short: 'recon', medium: 'forge', long: 'shiny' }
      ctx.store.expeditions = (ctx.store.expeditions as any[]).map((e) => {
        if (e.monIds && e.mission)
          return e
        return {
          ...e,
          mission: legacy[e.tier] ?? 'recon',
          monIds: [e.monId],
        }
      })
    },
  },
})
