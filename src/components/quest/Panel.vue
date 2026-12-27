<script setup lang="ts">
/**
 * Quêtes : une quête en grand, avec son action toujours sous la main, et une
 * ligne de tuiles pour en choisir une autre. Rien ne défile autour : seul le
 * contenu de la carte défile quand il est long.
 */
import type { QuestStep } from '~/type/quest'
import { ARC_VILLAGE, arcSteps, discoveries, zoneBooks } from '~/data/quests'
import { dailyClaimable, dailyDone } from '~/utils/dailyQuests'
import { dayKey } from '~/utils/dayKey'
import { chapterComplete } from '~/utils/quests'

interface Entry {
  key: string
  kind: 'festival' | 'main' | 'daily' | 'series' | 'arc' | 'books' | 'discoveries'
  short: string
  icon?: string
  portrait?: string
  count: number
  total: number
  claim: string[]
  done: boolean
  /** Étape en cours, pour la barre fine de la tuile. */
  step?: string
  /** Couleur de la fête, pour que sa tuile se repère. */
  accent?: string
}

const { t } = useI18n()
const festival = useFestival()
const quests = useQuests()
const pcApps = usePcAppsStore()
const store = quests.store
const zone = useZoneStore()
const dex = useShlagedexStore()
const multiExp = useMultiExpStore()
const laboratory = useLaboratoryStore()
const eggBox = useEggBoxStore()
const egg = useEggStore()
const { canAccess } = useZoneAccess(toRef(dex, 'highestLevel'))
const k = 'components.quest.Panel'

const claimable = computed(() => new Set(quests.claimable.value))
function zoneName(id?: string) {
  const name = quests.zoneName(id)
  return name
    ? t(name)
    : ''
}

/* Quête principale */
const chapter = computed(() => quests.current.value?.chapter ?? quests.chapters.value.at(-1)!)
const chapterNumber = computed(() => quests.chapters.value.indexOf(chapter.value) + 1)
const mainClaims = computed(() => quests.claimable.value.filter(id => id.startsWith('chapter:')
  || quests.chapters.value.some(c => c.steps.some(s => s.id === id))))
const mainStep = computed<QuestStep | undefined>(() => quests.current.value?.step)

/* Carnets de zone et découvertes */
const openBooks = computed(() => zoneBooks.filter((b) => {
  const z = zone.zones.find(z => z.id === b.zone)
  return !!z && canAccess(z)
}))
const bookDone = (id: string) => quests.booksDone.value.some(b => b.zone === id)
/** La zone en cours d'abord, puis les carnets inachevés. */
const sortedBooks = computed(() => [...openBooks.value].sort((a, b) =>
  Number(bookDone(a.zone)) - Number(bookDone(b.zone))
  || Number(b.zone === zone.currentId) - Number(a.zone === zone.currentId),
))
const openDiscoveries = computed(() => discoveries.filter((d) => {
  if (store.done[d.id])
    return true
  if (d.id === 'discover:multiexp')
    return multiExp.unlocked
  if (d.id === 'discover:expedition')
    return laboratory.isUnlocked
  if (d.id === 'discover:egg' && !eggBox.unlocked && !egg.incubator.length)
    return false
  if (d.target.kind !== 'poi')
    return true
  return !quests.blockedByLevel(d.target.poi) && (!d.target.app || pcApps.isOpen(d.target.app))
}).sort((a, b) => Number(!!store.done[a.id] && !claimable.value.has(a.id)) - Number(!!store.done[b.id] && !claimable.value.has(b.id))))

/* Arc d'Ondéjeune */
const arcIndex = computed(() => quests.arcStep.value)
const arcStepId = computed(() => arcSteps[arcIndex.value])
function side(choice: 'caillou' | 'ondejeune') {
  store.chooseArcSide(choice, dayKey(Date.now()))
}

/* Les tuiles */
const entries = computed<Entry[]>(() => {
  const list: Entry[] = []
  const required = chapter.value.steps
  // La fête passe devant : elle ne dure que quelques jours.
  const edition = festival.edition.value
  if (edition && festival.quests.value.length) {
    const id = edition.festival.id
    const wanted = festival.quests.value
    list.push({
      key: 'festival',
      kind: 'festival',
      short: t(`data.festivals.${id}.${edition.festival.nameKey?.(edition.start.getFullYear()) ?? 'name'}`),
      icon: edition.festival.icon,
      accent: edition.festival.accent,
      count: wanted.filter(festival.isClaimed).length,
      total: wanted.length,
      claim: wanted.filter(q => !festival.isClaimed(q) && festival.value(q) >= q.min).map(q => q.id),
      done: festival.allClaimed.value,
    })
  }
  list.push({
    key: 'main',
    kind: 'main',
    short: t(`${k}.short.main`),
    icon: 'i-carbon-flag-filled',
    count: required.filter(s => store.done[s.id]).length,
    total: required.length,
    claim: mainClaims.value,
    done: !quests.current.value,
  })
  if (store.daily) {
    const daily = store.daily.quests
    list.push({
      key: 'daily',
      kind: 'daily',
      short: t(`${k}.short.daily`),
      icon: 'i-carbon-calendar',
      count: daily.filter(dailyDone).length,
      total: daily.length,
      claim: dailyClaimable(store.daily),
      done: daily.every(dailyDone),
    })
  }
  if (quests.arcVisible.value) {
    list.push({
      key: 'arc',
      kind: 'arc',
      short: t(`${k}.short.arc`),
      portrait: 'ondejeune',
      count: arcIndex.value,
      total: arcSteps.length,
      claim: arcSteps.filter(id => claimable.value.has(id)),
      done: arcIndex.value >= arcSteps.length,
    })
  }
  for (const { series, count, total } of quests.seriesList.value) {
    list.push({
      key: `series:${series.id}`,
      kind: 'series',
      short: t(`data.questSeries.${series.id}.title`),
      portrait: series.giver,
      icon: series.icon,
      step: series.steps[count]?.id,
      count,
      total,
      claim: series.steps.map(s => s.id).filter(id => claimable.value.has(id)),
      done: count >= total,
    })
  }
  if (openBooks.value.length) {
    list.push({
      key: 'books',
      kind: 'books',
      short: t(`${k}.short.books`),
      icon: 'i-carbon-notebook',
      count: quests.booksDone.value.length,
      total: zoneBooks.length,
      claim: [],
      done: quests.booksDone.value.length >= zoneBooks.length,
    })
  }
  if (openDiscoveries.value.length) {
    const count = openDiscoveries.value.filter(d => store.done[d.id]).length
    list.push({
      key: 'discoveries',
      kind: 'discoveries',
      short: t(`${k}.short.discoveries`),
      icon: 'i-carbon-search',
      count,
      total: openDiscoveries.value.length,
      claim: discoveries.map(d => d.id).filter(id => claimable.value.has(id)),
      done: count >= openDiscoveries.value.length,
    })
  }
  return list
})

const showDone = ref(false)
const isDone = (e: Entry) => e.done && !e.claim.length
const doneCount = computed(() => entries.value.filter(isDone).length)
/** À récupérer d'abord, puis en cours ; les terminées à part. */
const tiles = computed(() => entries.value
  .filter(e => isDone(e) === showDone.value)
  .sort((a, b) => Number(b.kind === 'festival') - Number(a.kind === 'festival')
    || Number(!a.claim.length) - Number(!b.claim.length)))

/** Avancement de l'étape en cours, en pour cent, si elle demande une quantité. */
function tileProgress(e: Entry) {
  const p = e.step
    ? quests.stepProgress(e.step)
    : null
  return p
    ? p.value / p.min * 100
    : null
}

const achievements = useAchievementsStore()
const achievementRewards = computed(() => achievements.claimableList.length)
const festivalReady = () => festival.quests.value.filter(q => !festival.isClaimed(q) && festival.value(q) >= q.min)
/** Les récompenses de fête ne passent pas par le carnet des quêtes. */
function claimEntry(e: Entry) {
  if (e.kind === 'festival')
    festivalReady().forEach(festival.claim)
  else
    quests.claim(e.claim)
}
function claimEverything() {
  festivalReady().forEach(festival.claim)
  quests.claim(quests.claimable.value)
}

const showPath = ref(false)

/** À l'ouverture : une récompense qui attend, sinon la dernière quête consultée. */
const picked = ref<string | null>(entries.value.find(e => e.claim.length)?.key ?? store.selected)
const entry = computed(() => entries.value.find(e => e.key === picked.value)
  ?? tiles.value[0]
  ?? entries.value[0])
function select(key: string) {
  picked.value = key
  store.selected = key
  showPath.value = false
}
function toggleDone() {
  showDone.value = !showDone.value
  const first = tiles.value[0]
  if (first)
    select(first.key)
}

const series = computed(() => entry.value.kind === 'series'
  ? quests.seriesState(entry.value.key.slice(7))
  : undefined)

/** La quête en grand : qui la donne, ce qu'elle raconte, où elle en est. */
const header = computed(() => {
  const e = entry.value
  if (e.kind === 'main') {
    return {
      kind: t(`${k}.main`),
      title: `${chapterNumber.value}. ${t(`data.quests.chapter.${chapter.value.id}.title`)}`,
      line: t(`data.quests.chapter.${chapter.value.id}.note`),
    }
  }
  if (e.kind === 'festival') {
    const days = festival.left.value
    return {
      kind: `${t('components.festival.Card.kind')} · ${t('components.festival.Card.left', { n: days }, days)}`,
      title: e.short,
      line: '',
    }
  }
  if (e.kind === 'daily') {
    return {
      kind: t(`${k}.side`),
      title: t(`${k}.daily.title`),
      line: t(`${k}.daily.line`),
    }
  }
  if (series.value) {
    const id = series.value.series.id
    return {
      kind: t(`${k}.side`),
      title: t(`data.questSeries.${id}.title`),
      line: series.value.step
        ? quests.seriesText(id, series.value.count + 1, 'line')
        : t(`data.questSeries.${id}.outro`),
    }
  }
  if (e.kind === 'arc') {
    return {
      kind: t(`${k}.side`),
      title: t(`${k}.arc.title`),
      line: e.done
        ? t(`data.quests.arc.after.${store.arcSide ?? 'ondejeune'}`)
        : t(`data.quests.arc.${arcIndex.value + 1}.line`),
    }
  }
  return {
    kind: t(`${k}.side`),
    title: t(`${k}.short.${e.kind}`),
    line: e.kind === 'books'
      ? t(`${k}.bookHint`)
      : '',
  }
})

/** L'étape à faire (principale, série, arc) : libellé, indication, récompense, destination. */
const step = computed(() => {
  if (entry.value.kind === 'main' && mainStep.value) {
    const s = mainStep.value
    return {
      id: s.id,
      label: quests.stepText(s),
      hint: '',
      target: s.target,
      king: s.target?.kind === 'zone' && !!s.target.king,
    }
  }
  if (series.value?.step) {
    const s = series.value.step
    const n = series.value.count + 1
    const id = series.value.series.id
    return {
      id: s.id,
      label: quests.seriesText(id, n, 'title'),
      hint: quests.seriesHint(id, n),
      target: quests.targetOf(s),
      king: quests.targetOf(s)?.kind === 'zone' && (quests.targetOf(s) as { king?: boolean }).king === true,
    }
  }
  if (entry.value.kind === 'arc' && arcStepId.value) {
    const n = arcIndex.value + 1
    return {
      id: arcStepId.value,
      label: t(`data.quests.arc.${n}.title`),
      hint: '',
      // La troisième étape se joue ici même : choisir un camp.
      target: n === 3
        ? undefined
        : { kind: 'zone' as const, zone: ARC_VILLAGE },
      king: false,
    }
  }
  return undefined
})
const blocked = computed(() => step.value?.target && !quests.isHere(step.value.target, step.value.king)
  ? quests.goBlockedReason(step.value.target)
  : undefined)

const detailId = computed(() => entry.value.kind === 'main'
  ? `main:${chapter.value.id}`
  : entry.value.kind === 'series' || entry.value.kind === 'arc'
    ? entry.value.key
    : null)
</script>

<template>
  <div class="tiny-scrollbar h-full min-h-0 min-w-0 w-full flex flex-col gap-1.5 overflow-y-auto p-1" data-test="quest-panel">
    <section
      class="min-h-32 flex flex-1 flex-col overflow-hidden border-2 rounded-lg"
      :class="entry.kind === 'main' ? 'border-brand-500' : 'border-slate-200 dark:border-slate-700'"
      :style="entry.accent ? { borderColor: entry.accent } : undefined"
      :aria-label="header.title"
      data-test="quest-focus"
    >
      <div :key="entry.key" class="tiny-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-1.5">
        <!-- `data-festival` : le décor de la fête habille cet en-tête. -->
        <div
          class="flex items-center gap-2"
          :class="entry.kind === 'festival' ? 'rounded-md px-1 py-0.5' : ''"
          :data-festival="entry.kind === 'festival' ? festival.edition.value?.festival.id : undefined"
        >
          <div class="h-11 w-11 flex flex-none items-center justify-center overflow-hidden">
            <CharacterImage v-if="entry.portrait" :id="entry.portrait" :alt="header.title" :icon="entry.icon" class="h-full w-full object-cover object-top" />
            <span v-else class="text-2xl text-brand-500" :class="entry.icon" :style="{ color: entry.accent }" aria-hidden="true" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-baseline gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span class="min-w-0 flex-1 truncate font-bold tracking-wide uppercase">{{ header.kind }}</span>
              <span>{{ entry.count }}/{{ entry.total }}</span>
            </div>
            <div class="text-sm font-extrabold leading-tight">
              {{ header.title }}
            </div>
            <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true">
              <div class="h-full bg-brand-500" :style="{ width: `${entry.total ? entry.count / entry.total * 100 : 0}%` }" />
            </div>
          </div>
        </div>
        <p v-if="header.line" class="mt-1.5 text-xs italic">
          {{ header.line }}
        </p>

        <div v-if="step" class="mt-1.5 border-t border-slate-200 pt-1.5 dark:border-slate-700">
          <div class="text-sm font-bold">
            {{ step.label }}
          </div>
          <div v-if="step.hint" class="text-xs text-slate-600 dark:text-slate-300">
            <span class="i-carbon-location mr-0.5 inline-block align-text-bottom" aria-hidden="true" />{{ step.hint }}
          </div>
          <QuestProgress :step="step.id" class="mt-1" />
          <QuestPlaces :step="step.id" class="mt-1" />
          <QuestRewardChips v-if="quests.rewardOf(step.id)" class="mt-1" :reward="quests.rewardOf(step.id)!" />
          <div v-if="blocked" class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            {{ blocked }}
          </div>
          <div v-if="entry.kind === 'arc' && arcIndex === 2" class="mt-1 flex flex-wrap gap-1">
            <UiButton size="xs" variant="tonal" @click="side('caillou')">
              {{ t(`${k}.arc.caillou`) }}
            </UiButton>
            <UiButton size="xs" variant="tonal" @click="side('ondejeune')">
              {{ t(`${k}.arc.ondejeune`) }}
            </UiButton>
          </div>
        </div>

        <ol v-if="entry.kind === 'main' && showPath" class="mt-1.5 border-t border-slate-200 pt-1 dark:border-slate-700">
          <li v-for="(c, i) in quests.chapters.value" :key="c.id" class="flex items-center gap-2 py-0.5 text-sm">
            <span class="w-5 text-right text-xs text-slate-500">{{ i + 1 }}.</span>
            <span class="min-w-0 flex-1">{{ i + 1 > chapterNumber + 1 ? '???' : t(`data.quests.chapter.${c.id}.title`) }}</span>
            <span v-if="chapterComplete(c, store.done)" class="i-carbon-checkmark-filled text-emerald-600" :aria-label="t(`${k}.done`)" />
          </li>
        </ol>

        <QuestDaily v-if="entry.kind === 'daily'" />
        <FestivalCard v-if="entry.kind === 'festival'" />

        <ul v-if="entry.kind === 'books'" class="mt-1">
          <li v-for="book in sortedBooks" :key="book.zone" class="flex items-center gap-2 border-t border-slate-200 py-1 dark:border-slate-700">
            <button type="button" class="min-h-8 min-w-0 flex flex-1 items-center gap-2 text-left" @click="quests.openDetail(`book:${book.zone}`)">
              <span class="min-w-0 flex-1 truncate text-sm">{{ zoneName(book.zone) }}</span>
              <span class="flex flex-none gap-0.5" :aria-label="t(`${k}.stampCount`, { n: quests.stampsOf(book.zone).filter(s => s.done).length, total: 3 })">
                <span v-for="s in quests.stampsOf(book.zone)" :key="s.stamp" class="h-2 w-2 rounded-full" :class="s.done ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-600'" />
              </span>
            </button>
            <QuestGoButton v-if="!bookDone(book.zone)" :target="{ kind: 'zone', zone: book.zone }" />
          </li>
        </ul>

        <div v-if="entry.kind === 'discoveries'" class="mt-1">
          <QuestStep
            v-for="d in openDiscoveries"
            :key="d.id"
            :label="t(`data.quests.discovery.${d.id.split(':')[1]}.title`)"
            :hint="t(`data.quests.discovery.${d.id.split(':')[1]}.hint`)"
            :done="!!store.done[d.id]"
            :current="!store.done[d.id]"
            :reward="quests.rewardOf(d.id)"
            :claimable="claimable.has(d.id)"
            :target="d.target"
            @claim="quests.claim([d.id])"
          />
        </div>
      </div>

      <!-- L'action principale reste là, quoi que fasse le contenu. -->
      <div v-if="entry.kind === 'main' || detailId || entry.claim.length || step?.target" class="flex flex-none items-center gap-2 border-t border-slate-200 px-2 py-1 dark:border-slate-700">
        <button v-if="entry.kind === 'main'" type="button" class="min-h-8 text-xs text-slate-500 underline dark:text-slate-400" :aria-expanded="showPath" @click="showPath = !showPath">
          {{ t(`${k}.path`) }}
        </button>
        <button v-if="detailId" type="button" class="min-h-8 text-xs text-slate-500 underline dark:text-slate-400" @click="quests.openDetail(detailId)">
          {{ t(`${k}.details`) }}
        </button>
        <span class="flex-1" />
        <UiButton v-if="entry.claim.length" size="sm" variant="plain" tone="ok" @click="claimEntry(entry)">
          <div class="i-carbon-gift" />
          {{ t(`${k}.claim`) }}{{ entry.claim.length > 1 ? ` (${entry.claim.length})` : '' }}
        </UiButton>
        <QuestGoButton v-if="step?.target" size="sm" :variant="entry.claim.length ? 'tonal' : 'plain'" :target="step.target" :king="step.king" />
      </div>
    </section>

    <!-- Les quêtes défilent ; à droite, toujours au même endroit, on change de liste. -->
    <div class="w-full flex flex-none items-start gap-1">
      <QuestStrip :key="String(showDone)" class="flex-1" :label="t(`${k}.choose`)" :active="entry.key">
        <button
          v-if="quests.rewardCount.value - achievementRewards > entry.claim.length"
          type="button"
          class="h-16 w-18 flex flex-none flex-col snap-start items-center justify-center gap-0.5 rounded-lg bg-emerald-600 p-1 text-white"
          data-test="quest-claim-all"
          @click="claimEverything"
        >
          <span class="i-carbon-gift text-lg" aria-hidden="true" />
          <span class="text-center text-[10px] font-bold leading-tight">{{ t(`${k}.claimAll`) }} ({{ quests.rewardCount.value - achievementRewards }})</span>
        </button>
        <button
          v-for="e in tiles"
          :key="e.key"
          type="button"
          role="option"
          :aria-selected="e.key === entry.key"
          class="relative h-16 w-18 flex flex-none flex-col snap-start items-center justify-center gap-0.5 border-2 rounded-lg p-1"
          :class="e.key === entry.key ? 'border-brand-500 bg-brand-500/10' : 'border-slate-200 dark:border-slate-700'"
          :style="e.accent ? { borderColor: e.accent } : undefined"
          @click="select(e.key)"
        >
          <span class="h-7 w-7 flex items-center justify-center overflow-hidden">
            <CharacterImage v-if="e.portrait" :id="e.portrait" alt="" :icon="e.icon" class="h-full w-full object-cover object-top" />
            <span v-else class="text-lg text-brand-500" :class="e.icon" :style="{ color: e.accent }" aria-hidden="true" />
          </span>
          <span class="w-full truncate text-center text-[10px] leading-tight">{{ e.short }}</span>
          <span class="h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true">
            <span class="block h-full bg-brand-500" :style="{ width: `${e.total ? e.count / e.total * 100 : 0}%` }" />
          </span>
          <span class="h-0.5 w-full overflow-hidden rounded-full" :class="tileProgress(e) === null ? '' : 'bg-slate-200 dark:bg-slate-700'" aria-hidden="true">
            <span class="block h-full bg-emerald-600" :style="{ width: `${tileProgress(e) ?? 0}%` }" />
          </span>
          <span v-if="e.claim.length" class="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-rose-600 px-1 text-[10px] text-white">{{ e.claim.length }}</span>
        </button>
      </QuestStrip>
      <button
        type="button"
        class="ml-auto h-16 w-16 flex flex-none flex-col items-center justify-center gap-0.5 border border-brand/40 rounded-lg bg-brand/15 p-1 text-brand-ink transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-brand enabled:active:bg-brand/35 enabled:hover:bg-brand/25"
        :disabled="!doneCount && !showDone"
        :aria-pressed="showDone"
        data-test="quest-nav"
        @click="toggleDone"
      >
        <span class="text-xl" :class="showDone ? 'i-carbon-arrow-left' : 'i-carbon-checkmark-outline'" aria-hidden="true" />
        <span class="text-center text-[10px] font-bold leading-tight">{{ showDone ? t(`${k}.navBack`) : `${t(`${k}.navDone`)} (${doneCount})` }}</span>
      </button>
    </div>
  </div>
</template>
