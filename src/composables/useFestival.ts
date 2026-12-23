import type { FestivalQuest } from '~/type/festival'
import { createSharedComposable, useIntervalFn } from '@vueuse/core'
import { useFestivalStore } from '~/stores/festival'
import { daysLeft } from '~/utils/festivalCalendar'

/** Quêtes et coffre de la fête en cours. */
export const useFestival = createSharedComposable(() => {
  const store = useFestivalStore()
  const achievements = useAchievementsStore()
  const lootBox = useLootBoxStore()
  useIntervalFn(() => (store.now = Date.now()), 60_000)

  const edition = computed(() => store.edition)
  /** Une fête sans quêtes n'est pas encore codée : rien à montrer. */
  const quests = computed(() => edition.value?.festival.quests ?? [])
  const progress = computed(() => edition.value
    ? store.editions[edition.value.key]
    : undefined)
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
    if (!value || !quests.value.length || store.editions[value.key])
      return
    store.editions[value.key] = {
      baseline: Object.fromEntries(quests.value.map(q => [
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
