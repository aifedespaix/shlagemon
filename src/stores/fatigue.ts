import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { notifyAchievement } from '~/stores/achievements'
import {
  addFatigue,
  exhaustionRemainingMs,
  FATIGUE_FIGHT_MAX_STEP_MS,
  FATIGUE_FIGHT_PER_MIN,
  FATIGUE_PASSIVE_PER_MIN,
  FATIGUE_RECEIVER_RATIO,
  fatigueForWin,
  fatigueOf,
  isExhausted,
  isRested,
  pickRelief,
  REST_SLOTS,
  settleFatigue,
  startRest,
  stopRest,
} from '~/utils/fatigue'
import { itemPerk } from '~/utils/itemPerks'
import { travelAction } from '~/utils/notificationActions'

/**
 * Fatigue des Shlagémons : elle monte avec les victoires, redescend de 1 %/min,
 * et épuise au maximum pour 24 h (24 min à l'auberge « Au Veau Couché »).
 * L'état vit sur chaque Shlagémon (donc dans la sauvegarde) ; ce store ne
 * garde qu'une horloge réactive et les gestes du joueur.
 */
export const useFatigueStore = defineStore('fatigue', () => {
  const dex = useShlagedexStore()
  const now = ref(Date.now())

  const resting = computed(() => dex.shlagemons.filter(m => m.resting))
  const freeSlots = computed(() => Math.max(0, REST_SLOTS - resting.value.length))

  // L'horloge n'est lue que si le résultat en dépend : un Shlagémon reposé ne
  // doit pas se réabonner à `now` (170 cartes se redessinaient à chaque victoire).
  function levelOf(mon: DexShlagemon): number {
    if (!mon.exhaustedUntil && !(mon.fatigue && mon.fatigue > 0))
      return 0
    return fatigueOf(mon, now.value)
  }
  function exhausted(mon: DexShlagemon): boolean {
    return !!mon.exhaustedUntil && isExhausted(mon, now.value)
  }
  function remainingMs(mon: DexShlagemon): number {
    return mon.exhaustedUntil
      ? exhaustionRemainingMs(mon, now.value)
      : 0
  }

  /**
   * Un Shlagémon vient de s'épuiser : s'il est le principal, le Shlagémon
   * disponible (ni épuisé, ni occupé) à l'attaque la plus proche de la sienne
   * prend le relais, voir `pickRelief`. Sans
   * remplaçant il reste « à bout de souffle » (dégâts ÷10), sans blocage.
   */
  function warnExhausted(mon: DexShlagemon) {
    notifyAchievement({ type: 'tally', key: 'burnout' })
    useStatsStore().recordBurnout(mon.id)
    const t = Date.now()
    const relief = dex.activeShlagemon?.id === mon.id
      ? pickRelief(
          dex.shlagemons.filter(m => m.id !== mon.id && !m.busy && !m.resting && !isExhausted(m, t)),
          dex.restedAttack(mon),
          dex.restedAttack,
        )
      : undefined
    if (relief)
      dex.setActiveShlagemon(relief)
    const swapped = relief && dex.activeShlagemon?.id === relief.id
    const name = i18n.global.t(mon.base.name)
    toast.warning(swapped
      ? i18n.global.t('stores.fatigue.exhaustedSwapped', {
          name,
          next: i18n.global.t(relief.base.name),
        })
      : i18n.global.t('stores.fatigue.exhausted', { name }), {
      category: 'shlagemon',
      level: 2,
      action: travelAction('restHome'),
    })
  }

  /**
   * Une victoire : le principal prend la fatigue pleine, les receveurs du
   * multi-EXP la moitié.
   *
   * @param principal - Shlagémon principal.
   * @param receivers - Shlagémons qui touchent de l'XP via le multi-EXP.
   * @param trainerTeamSize - Taille de l'équipe adverse face à un dresseur, un roi ou à l'arène
   * (bien plus fatigant qu'un sauvage).
   */
  function recordWin(principal: DexShlagemon | null | undefined, receivers: readonly DexShlagemon[], trainerTeamSize?: number) {
    const t = Date.now()
    const gain = fatigueForWin(trainerTeamSize)
    if (principal && !principal.resting && addFatigue(principal, gain * (1 - itemPerk(principal.heldItemId, 'fatigue') / 100), t))
      warnExhausted(principal)
    for (const mon of receivers) {
      if (!mon.resting && addFatigue(mon, gain * FATIGUE_RECEIVER_RATIO, t))
        warnExhausted(mon)
    }
    now.value = t
  }

  function canRest(mon: DexShlagemon): boolean {
    return !mon.resting && !mon.busy && freeSlots.value > 0
  }

  /** Dépose le Shlagémon à l'auberge (il devient occupé). */
  function rest(id: string): boolean {
    const mon = dex.shlagemons.find(m => m.id === id)
    if (!mon || !canRest(mon))
      return false
    if (fatigueOf(mon, Date.now()) > 0)
      notifyAchievement({ type: 'rest-start', id })
    // L'arc d'Ondéjeune ne compte que les siestes faites à l'auberge.
    useQuestsStore().note('rest')
    useQuestsStore().trackDaily({ kind: 'rest' })
    useStatsStore().recordRest()
    startRest(mon, Date.now())
    dex.setBusy(id, true)
    now.value = Date.now()
    return true
  }

  /** Le reprend, reposé ou pas. */
  function release(id: string): boolean {
    const mon = dex.shlagemons.find(m => m.id === id)
    if (!mon || !mon.resting)
      return false
    notifyAchievement({
      type: 'rest-end',
      id,
      rested: isRested(mon, Date.now()),
    })
    stopRest(mon, Date.now())
    dex.setBusy(id, false)
    now.value = Date.now()
    return true
  }

  let lastTick = Date.now()
  /** Le principal est en plein combat (sauvage, dresseur, roi ou arène). */
  function isFighting(): boolean {
    return useMainPanelStore().isBattle || useArenaStore().inBattle
  }

  /** Temps de combat : pas de récupération et fatigue continue, même si les combats sont lents. */
  function accrueFightTime(t: number) {
    const dt = Math.min(Math.max(0, t - lastTick), FATIGUE_FIGHT_MAX_STEP_MS)
    const principal = dex.activeShlagemon
    if (dt <= 0 || !principal || principal.resting || !isFighting())
      return
    const perMin = FATIGUE_PASSIVE_PER_MIN + FATIGUE_FIGHT_PER_MIN * (1 - itemPerk(principal.heldItemId, 'fatigue') / 100)
    if (addFatigue(principal, perMin * dt / 60_000, t))
      warnExhausted(principal)
  }

  function tick() {
    const t = Date.now()
    accrueFightTime(t)
    lastTick = t
    now.value = t
    for (const mon of resting.value) {
      if (isRested(mon, t)) {
        notifyAchievement({ type: 'rest-end', id: mon.id, rested: true })
        settleFatigue(mon, t)
        stopRest(mon, t)
        dex.setBusy(mon.id, false)
        toast.success(i18n.global.t('stores.fatigue.rested', {
          name: i18n.global.t(mon.base.name),
        }), {
          category: 'shlagemon',
          level: 2,
          action: travelAction('restHome'),
        })
      }
    }
  }

  if (!import.meta.env.SSR)
    useIntervalFn(tick, 5000)

  return {
    now,
    resting,
    freeSlots,
    levelOf,
    exhausted,
    remainingMs,
    recordWin,
    canRest,
    rest,
    release,
    tick,
  }
})
