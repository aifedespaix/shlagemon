import type { DexShlagemon } from '~/type/shlagemon'
import type { MultiExpGoal, PlanMon } from '~/utils/multiExpPlan'
import { defineStore } from 'pinia'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { isExhausted, MULTI_EXP_MAX_LEVEL_GAP } from '~/utils/fatigue'
import { getMultiExpHint } from '~/utils/multiExpHint'
import { pickCoach, planTeam } from '~/utils/multiExpPlan'
import { openAction } from '~/utils/notificationActions'

/**
 * Remplissage automatique du Multi-EXP, principal conseillé et remplacement
 * des membres qui ont fini.
 */
export const useMultiExpAutoStore = defineStore('multiExpAuto', () => {
  const dex = useShlagedexStore()
  const multiExp = useMultiExpStore()
  const lineage = useLineageStore()
  const fatigue = useFatigueStore()

  /** Ne prendre que ceux qui gagnent avec le principal actuel. */
  const keepPrincipal = ref(false)
  /** Remplacer seul les membres épuisés, au plafond ou qui n'ont plus d'évolution utile. */
  const autoReplace = ref(false)
  /** Dernier objectif appliqué : sert aux remplacements. */
  const goal = ref<MultiExpGoal>('low')
  /** L'équipe est encore celle de cet objectif, pas retouchée à la main. */
  const applied = ref(false)

  function newEvolutionIn(mon: DexShlagemon): number | null {
    const evo = getMultiExpHint(mon, lineage.ownedIds, lineage.statusOf(mon.base.id)).evolution
    return evo && evo.state === 'new' && evo.kind === 'lvl' && !evo.blocked
      ? evo.remaining
      : null
  }

  function toPlanMon(mon: DexShlagemon): PlanMon {
    const free = !mon.busy && !isExhausted(mon, fatigue.now)
    return {
      id: mon.id,
      lvl: mon.lvl,
      canLead: free,
      canGain: free && !mon.xpLocked && !multiExp.wasted(mon),
      newEvolutionIn: newEvolutionIn(mon),
    }
  }

  const byId = (id: string | null | undefined) => dex.shlagemons.find(m => m.id === id)

  /** Ce que donnerait l'objectif choisi, sans rien changer. */
  function preview(target: MultiExpGoal) {
    const plan = planTeam(target, {
      mons: dex.shlagemons.map(toPlanMon),
      principalId: dex.activeShlagemon?.id ?? null,
      slots: multiExp.slots,
      gap: MULTI_EXP_MAX_LEVEL_GAP,
      keepPrincipal: keepPrincipal.value,
    })
    return {
      principal: byId(plan.principalId),
      team: plan.teamIds.map(byId).filter((m): m is DexShlagemon => !!m),
    }
  }

  /**
   * Membres trop bas pour le principal actuel, et le plus fort principal qui
   * les ferait tous gagner (`null` si personne ne convient).
   */
  const coach = computed(() => {
    const low = multiExp.members.filter(m => multiExp.status(m) === 'tooLow')
    if (!low.length)
      return null
    const floor = low.reduce((min, m) => Math.min(min, m.lvl), Number.POSITIVE_INFINITY)
    const picked = pickCoach(dex.shlagemons.map(toPlanMon), floor, MULTI_EXP_MAX_LEVEL_GAP, '')
    return { low, mon: byId(picked?.id) ?? null }
  })

  /** Hors liste, quelqu'un a une nouvelle évolution et peut monter avec ce principal. */
  function evolutionWaiting() {
    const principal = dex.activeShlagemon
    const min = (principal?.lvl ?? 0) - MULTI_EXP_MAX_LEVEL_GAP
    return dex.shlagemons.some(m => m.id !== principal?.id && !multiExp.isMember(m.id)
      && m.lvl >= min && toPlanMon(m).canGain && newEvolutionIn(m) !== null)
  }

  /**
   * Membres à remplacer : au plafond, ou, pour faire évoluer, sans évolution
   * alors qu'un autre en attend une (les places de complément restent sinon).
   */
  const finished = computed(() => {
    const waiting = goal.value === 'evo' && evolutionWaiting()
    return multiExp.members.filter(m =>
      multiExp.status(m) === 'maxed'
      || (waiting && newEvolutionIn(m) === null),
    )
  })

  /** Complète jusqu'à `count` places libres selon l'objectif, avec le principal actuel. */
  function refill(count: number): DexShlagemon[] {
    const principal = dex.activeShlagemon
    const plan = planTeam(goal.value, {
      mons: dex.shlagemons.filter(m => !multiExp.isMember(m.id) || m.id === principal?.id).map(toPlanMon),
      principalId: principal?.id ?? null,
      slots: count,
      gap: MULTI_EXP_MAX_LEVEL_GAP,
      keepPrincipal: true,
    })
    return plan.teamIds.filter(id => multiExp.add(id)).map(id => byId(id)!)
  }

  function announce(added: DexShlagemon[]) {
    if (!added.length)
      return
    toast.success(i18n.global.t('stores.multiExpAuto.replaced', {
      names: added.map(m => i18n.global.t(m.base.name)).join(', '),
    }), {
      category: 'shlagemon',
      level: 1,
      action: openAction('multiExp'),
    })
  }

  watch(() => autoReplace.value && finished.value.map(m => m.id).join(','), (key) => {
    if (!key)
      return
    const gone = finished.value.map(m => m.id)
    for (const id of gone)
      multiExp.remove(id)
    announce(refill(gone.length).filter(m => !gone.includes(m.id)))
  })

  // Un épuisé ou un occupé quitte la liste tout seul : on comble sa place.
  watch(() => multiExp.autoRemoved, () => {
    if (autoReplace.value)
      announce(refill(multiExp.slots - multiExp.members.length))
  })

  function reset() {
    keepPrincipal.value = false
    autoReplace.value = false
    goal.value = 'low'
    applied.value = false
  }

  return {
    keepPrincipal,
    autoReplace,
    goal,
    applied,
    coach,
    finished,
    preview,
    refill,
    reset,
  }
}, {
  persist: {
    pick: [
      'keepPrincipal',
      'autoReplace',
      'goal',
      'applied',
    ],
  },
})
