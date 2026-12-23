import type { DexShlagemon } from '~/type/shlagemon'
import type { MultiExpGoal, PlanMon } from '~/utils/multiExpPlan'
import { defineStore } from 'pinia'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { isExhausted, MULTI_EXP_MAX_LEVEL_GAP } from '~/utils/fatigue'
import { nextLevelEvolution, pickCoach, planTeam } from '~/utils/multiExpPlan'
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

  /** Ne prendre que ceux qui gagnent avec le principal actuel (sinon il est choisi tout seul). */
  const keepPrincipal = ref(false)
  /** Remplacer seul les membres épuisés, au plafond ou qui n'ont plus d'évolution utile. */
  const autoReplace = ref(false)
  /** Dernier objectif appliqué : sert aux remplacements. */
  const goal = ref<MultiExpGoal>('low')
  /** L'équipe est encore celle de cet objectif, pas retouchée à la main. */
  const applied = ref(false)
  /** Ajoutés à la main alors qu'ils n'avaient plus d'évolution utile : on les laisse. */
  const kept = ref<string[]>([])

  function newEvolutionIn(mon: DexShlagemon): number | null {
    const next = nextLevelEvolution(mon, lineage.ownedIds)
    return next?.isNew
      ? next.remaining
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
      wouldMerge: nextLevelEvolution(mon, lineage.ownedIds)?.isNew === false,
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

  /**
   * Dans une équipe « Faire évoluer » : ceux dont l'évolution n'ajouterait plus
   * d'espèce (XP inutile, voire une espèce perdue par fusion).
   */
  const done = computed(() => goal.value === 'evo'
    ? multiExp.members.filter(m => multiExp.status(m) !== 'maxed'
      && !kept.value.includes(m.id)
      && newEvolutionIn(m) === null)
    : [])

  /** Membres à remplacer : au plafond, ou qui n'ont plus rien à faire évoluer. */
  const finished = computed(() => [
    ...multiExp.members.filter(m => multiExp.status(m) === 'maxed'),
    ...done.value,
  ])

  /** Choix fait à la main : un Shlagémon sans évolution à viser reste quand même. */
  function keepByHand(mon: DexShlagemon) {
    if (goal.value === 'evo' && newEvolutionIn(mon) === null && !kept.value.includes(mon.id))
      kept.value = [...kept.value, mon.id]
  }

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

  /**
   * Peut-on changer de principal en suivant l'équipe ? Pas si le joueur a fait
   * son équipe à la main, pas pendant un combat de dresseur, de roi ou d'arène,
   * et jamais contre la prédilection de la zone.
   */
  function canLeadItself() {
    if (keepPrincipal.value || !applied.value || usePrincipalChangeStore().queued)
      return false
    const panel = useMainPanelStore().current
    if (panel === 'trainerBattle' || panel === 'arena' || useArenaStore().inBattle)
      return false
    return !useZoneFavoriteStore().favoriteOf(useZoneStore().currentId)
  }

  /** Refait l'équipe de l'objectif, principal compris. */
  function replan() {
    const { principal, team } = preview(goal.value)
    if (!principal || !team.length)
      return false
    const newLead = principal.id !== dex.activeShlagemon?.id
    const added = team.filter(m => !multiExp.isMember(m.id))
    if (!newLead && !added.length && team.length === multiExp.members.length)
      return false
    if (newLead)
      usePrincipalChangeStore().requestAfterFight(principal)
    multiExp.setTeam(team.map(m => m.id))
    if (newLead) {
      toast.success(i18n.global.t('stores.multiExpAuto.newPrincipal', {
        name: i18n.global.t(principal.base.name),
      }), {
        category: 'shlagemon',
        level: 1,
        action: openAction('multiExp'),
      })
    }
    else {
      announce(added)
    }
    return true
  }

  function announceDone(mons: DexShlagemon[]) {
    if (!mons.length)
      return
    toast.success(i18n.global.t('stores.multiExpAuto.done', {
      names: mons.map(m => i18n.global.t(m.base.name)).join(', '),
    }), {
      category: 'shlagemon',
      level: 1,
      action: openAction('multiExp'),
    })
  }

  /** Sort ceux qui ont fini et donne les places libres aux suivants. */
  function replaceFinished() {
    const gone = finished.value.map(m => m.id)
    for (const id of gone)
      multiExp.remove(id)
    // Toutes les places libres : une évolution peut en rendre d'autres utiles.
    return refill(multiExp.slots - multiExp.members.length).filter(m => !gone.includes(m.id))
  }

  function update() {
    const leaving = [...done.value]
    if (!(canLeadItself() && replan()))
      announce(replaceFinished())
    announceDone(leaving.filter(m => !multiExp.isMember(m.id)))
  }

  // Ce qui demande une adaptation : un membre a fini, ou est devenu trop bas
  // alors que le principal peut suivre.
  const stale = computed(() => {
    if (!autoReplace.value)
      return ''
    const done = finished.value.map(m => m.id)
    const low = canLeadItself()
      ? multiExp.members.filter(m => multiExp.status(m) === 'tooLow').map(m => m.id)
      : []
    return done.length || low.length
      ? `${done.join(',')}|${low.join(',')}`
      : ''
  })
  watch(stale, (key) => {
    if (key)
      update()
  })

  // Un épuisé ou un occupé quitte la liste tout seul : on comble sa place.
  watch(() => multiExp.autoRemoved, () => {
    if (!autoReplace.value)
      return
    if (canLeadItself())
      replan()
    else
      announce(refill(multiExp.slots - multiExp.members.length))
  })

  function reset() {
    keepPrincipal.value = false
    autoReplace.value = false
    goal.value = 'low'
    applied.value = false
    kept.value = []
  }

  return {
    keepPrincipal,
    autoReplace,
    goal,
    applied,
    kept,
    coach,
    done,
    finished,
    keepByHand,
    replaceFinished,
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
      'kept',
    ],
  },
})
