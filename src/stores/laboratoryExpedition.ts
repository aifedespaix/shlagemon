import type { ExpeditionTierId } from '~/utils/laboratoryExpedition'
import { defineStore } from 'pinia'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { canSend, EXPEDITION_SLOTS, expeditionShlagpur, expeditionTiers } from '~/utils/laboratoryExpedition'
import { weeklyType } from '~/utils/laboratoryWeekly'
import { travelAction } from '~/utils/notificationActions'

export interface Expedition {
  id: string
  monId: string
  tier: ExpeditionTierId
  startedAt: number
  endsAt: number
  /** Le Shlagémon envoyé était du type de la semaine au départ. */
  weeklyMatch: boolean
}

/**
 * Expéditions d'équipe du Laboratoire : un Shlagémon part, revient avec des
 * Shlagpur et une boîte. Les vagues repoussées raccourcissent le trajet.
 */
export const useLaboratoryExpeditionStore = defineStore('laboratoryExpedition', () => {
  const dex = useShlagedexStore()
  const expeditions = ref<Expedition[]>([])
  const now = ref(Date.now())
  const notified = new Set<string>()

  const freeSlots = computed(() => EXPEDITION_SLOTS - expeditions.value.length)
  const readyCount = computed(() => expeditions.value.filter(e => e.endsAt <= now.value).length)

  function isReady(e: Expedition) {
    return e.endsAt <= now.value
  }

  function remainingMs(e: Expedition) {
    return Math.max(0, e.endsAt - now.value)
  }

  function start(tierId: ExpeditionTierId, monId: string): boolean {
    const tier = expeditionTiers[tierId]
    const mon = dex.shlagemons.find(m => m.id === monId)
    if (!mon || mon.busy || freeSlots.value <= 0 || !canSend(tier, mon.lvl))
      return false
    const at = Date.now()
    expeditions.value.push({
      id: `${at.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      monId,
      tier: tierId,
      startedAt: at,
      endsAt: at + tier.durationMs,
      weeklyMatch: mon.base.types.some(t => t.id === weeklyType()),
    })
    dex.setBusy(monId, true)
    now.value = at
    return true
  }

  /** Récupère le butin d'une expédition terminée. */
  function collect(id: string) {
    const idx = expeditions.value.findIndex(e => e.id === id)
    if (idx === -1)
      return null
    const exp = expeditions.value[idx]
    if (!isReady(exp))
      return null
    expeditions.value.splice(idx, 1)
    notified.delete(exp.id)
    const tier = expeditionTiers[exp.tier]
    const shlagpur = expeditionShlagpur(tier, exp.weeklyMatch)
    useGameStore().addShlagpur(shlagpur)
    useLootBoxStore().grant(tier.box, 'laboratory')
    dex.setBusy(exp.monId, false)
    return { shlagpur, box: tier.box }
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
    notified.clear()
  }

  useIntervalFn(tick, 1000)

  return {
    expeditions,
    now,
    freeSlots,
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
  },
})
