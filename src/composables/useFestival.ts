import type { FestivalQuest } from '~/type/festival'
import { createSharedComposable, useIntervalFn } from '@vueuse/core'
import { festivals } from '~/data/festivals'
import { PC_APP_OF_STAT } from '~/data/pc/unlocks'
import { useFestivalStore } from '~/stores/festival'
import { daysLeft } from '~/utils/festivalCalendar'

/** Quêtes et coffre de la fête en cours. */
export const useFestival = createSharedComposable(() => {
  const store = useFestivalStore()
  const achievements = useAchievementsStore()
  const lootBox = useLootBoxStore()
  useIntervalFn(() => (store.now = Date.now()), 60_000)

  const edition = computed(() => store.edition)

  // Coffre déjà gagné et ouvert sans l'objet exclusif (ajouté après coup) : on le rend.
  const owedRewards = computed(() => festivals.flatMap((festival) => {
    const id = festival.reward
    if (!id || useInventoryStore().owns(id) || lootBox.pending.some(b => b.festival === festival.id))
      return []
    const won = Object.keys(lootBox.granted).some(k => k.startsWith(`festival:${festival.id}:`) && k.endsWith(':chest'))
    return won
      ? [id]
      : []
  }))
  watch(owedRewards, ids => ids.forEach(id => useInventoryStore().add(id, 1, { toast: true })), { immediate: true })
  const progress = computed(() => edition.value
    ? store.editions[edition.value.key]
    : undefined)
  const pcApps = usePcAppsStore()
  /** Toutes les quêtes de l'édition : leurs compteurs sont relevés d'emblée. */
  const all = computed(() => edition.value?.festival.quests ?? [])
  /**
   * Celles que le joueur peut faire : pas d'application du PC pas encore arrivée.
   * Une fête sans quêtes n'est pas encore codée : rien à montrer.
   */
  const quests = computed(() => all.value.filter((q) => {
    const app = PC_APP_OF_STAT[q.stat]
    return !app || pcApps.isOpen(app) || !!progress.value?.claimed[q.id]
  }))
  const left = computed(() => edition.value
    ? daysLeft(edition.value, store.now)
    : 0)

  function stat(key: string): number {
    const counters = achievements.counters
    if (key === 'captures' || key === 'wins' || key === 'shiny' || key === 'kings')
      return counters[key]
    return counters.tallies[key] ?? 0
  }

  // Au premier passage d'une édition, on relève les compteurs.
  watch(edition, (value) => {
    if (!value || !all.value.length || store.editions[value.key])
      return
    store.editions[value.key] = {
      baseline: Object.fromEntries(all.value.map(q => [
        q.stat,
        stat(q.stat),
      ])),
      claimed: {},
    }
  }, { immediate: true })

  function value(quest: FestivalQuest): number {
    const base = progress.value?.baseline[quest.stat]
    return base === undefined
      ? 0
      : Math.min(quest.min, Math.max(0, stat(quest.stat) - base))
  }

  const isClaimed = (quest: FestivalQuest) => !!progress.value?.claimed[quest.id]
  const allClaimed = computed(() => quests.value.length > 0 && quests.value.every(isClaimed))

  function claim(quest: FestivalQuest) {
    const current = edition.value
    if (!current || !progress.value || isClaimed(quest) || value(quest) < quest.min)
      return
    progress.value.claimed[quest.id] = true
    lootBox.grant(quest.box, 'event', `festival:${current.key}:${quest.id}`)
    const chest = current.festival.chest
    if (chest && allClaimed.value)
      lootBox.grant(chest.tier, 'event', `festival:${current.key}:chest`, false, current.festival.id)
  }

  const claimable = computed(() => quests.value.filter(q => !isClaimed(q) && value(q) >= q.min).length)

  return {
    edition,
    quests,
    left,
    value,
    isClaimed,
    allClaimed,
    claimable,
    claim,
  }
})
