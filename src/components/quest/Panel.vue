<script setup lang="ts">
import type { Discovery } from '~/data/quests'
/**
 * Quêtes : la principale (un chapitre à la fois), trois secondaires au plus,
 * l'arc d'Ondéjeune, puis les carnets de zone et les découvertes.
 */
import type { QuestStep, ZoneBook } from '~/type/quest'
import { arcSteps, discoveries, zoneBooks } from '~/data/quests'
import { MAX_FOLLOWED } from '~/stores/quests'
import { dayKey } from '~/utils/dayKey'
import { chapterComplete } from '~/utils/quests'

const { t } = useI18n()
const quests = useQuests()
const store = quests.store
const zone = useZoneStore()
const dex = useShlagedexStore()
const multiExp = useMultiExpStore()
const laboratory = useLaboratoryStore()
const eggBox = useEggBoxStore()
const egg = useEggStore()
const { canAccess } = useZoneAccess(toRef(dex, 'highestLevel'))
const k = 'components.quest.Panel'

const seriesOpen = ref(true)
const seriesDone = computed(() => quests.seriesList.value.filter(s => !s.step).length)

const open = ref<'books' | 'discoveries' | 'path' | null>(null)
function toggle(section: 'books' | 'discoveries' | 'path') {
  open.value = open.value === section
    ? null
    : section
}

const claimable = computed(() => new Set(quests.claimable.value))

function zoneName(id?: string) {
  const name = quests.zoneName(id)
  return name
    ? t(name)
    : ''
}
function stepLabel(step: QuestStep) {
  return t(step.label, {
    zone: zoneName(step.zone),
  })
}

/* Quête principale */
const chapter = computed(() => quests.current.value?.chapter
  ?? quests.chapters.value.findLast(c => chapterComplete(c, store.done)))
const chapterNumber = computed(() => quests.chapters.value.indexOf(chapter.value!) + 1)
/** Les étapes à montrer, plus celles d'anciens chapitres dont la récompense attend. */
const pastClaims = computed(() => quests.chapters.value
  .filter(c => c !== chapter.value)
  .flatMap(c => c.steps)
  .filter(s => claimable.value.has(s.id))
  .length
  + quests.chapters.value.filter(c => claimable.value.has(`chapter:${c.id}`)).length)

/* Carnets de zone et découvertes */
const bookDone = (book: ZoneBook) => quests.booksDone.value.includes(book)

const openBooks = computed(() => zoneBooks.filter((b) => {
  const z = zone.zones.find(z => z.id === b.zone)
  return !!z && canAccess(z)
}))
/** La zone en cours d'abord, puis les carnets inachevés. */
const sortedBooks = computed(() => [...openBooks.value].sort((a, b) =>
  Number(bookDone(a)) - Number(bookDone(b))
  || Number(b.zone === zone.currentId) - Number(a.zone === zone.currentId),
))

function discoveryOpen(d: Discovery) {
  if (store.done[d.id])
    return true
  if (d.id === 'discover:multiexp')
    return multiExp.unlocked
  if (d.id === 'discover:expedition')
    return laboratory.isUnlocked
  if (d.id === 'discover:egg' && !eggBox.unlocked && !egg.incubator.length)
    return false
  return d.target.kind !== 'poi' || !quests.blockedByLevel(d.target.poi)
}
const openDiscoveries = computed(() => discoveries.filter(discoveryOpen))
const discoveriesDone = computed(() => discoveries.filter(d => store.done[d.id]).length)

/* Secondaires suivies, ou proposées tant que le joueur n'a rien choisi. */
const followable = computed(() => [
  ...sortedBooks.value.filter(b => !bookDone(b)).map(b => `book:${b.zone}`),
  ...openDiscoveries.value.filter(d => !store.done[d.id]).map(d => d.id),
])
const followed = computed(() => {
  const chosen = store.followed.filter(id => followable.value.includes(id))
  if (chosen.length)
    return chosen
  return [
    ...followable.value.filter(id => id.startsWith('book:')).slice(0, 1),
    ...followable.value.filter(id => id.startsWith('discover:')).slice(0, 2),
  ]
})
const followedBooks = computed(() => zoneBooks.filter(b => followed.value.includes(`book:${b.zone}`)))
const followedDiscoveries = computed(() => discoveries.filter(d => followed.value.includes(d.id)))
const isFollowed = (id: string) => store.followed.includes(id)
const followFull = computed(() => store.followed.filter(id => followable.value.includes(id)).length >= MAX_FOLLOWED)

/* Arc d'Ondéjeune */
const arcIndex = computed(() => quests.arcStep.value)
const arcDone = computed(() => arcIndex.value >= arcSteps.length)
const arcShown = computed(() => arcSteps
  .map((id, i) => ({ id, n: i + 1 }))
  .filter(s => s.n <= arcIndex.value + 1))
function side(choice: 'caillou' | 'ondejeune') {
  store.chooseArcSide(choice, dayKey(Date.now()))
}

const card = 'rounded-lg border border-slate-200 p-2 dark:border-slate-700'
const heading = 'px-0.5 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400'
</script>

<template>
  <LayoutScrollablePanel>
    <template #header>
      <div v-if="quests.claimable.value.length || quests.titles.value.length" class="w-full flex flex-col gap-1.5 px-2 pb-1.5">
        <UiButton
          v-if="quests.claimable.value.length"
          variant="plain"
          tone="ok"
          size="sm"
          block
          @click="quests.claim(quests.claimable.value)"
        >
          <div class="i-carbon-gift" />
          {{ t(`${k}.claimAll`, { n: quests.claimable.value.length }) }}
        </UiButton>
        <label v-if="quests.titles.value.length" class="flex items-center gap-2 text-xs">
          {{ t(`${k}.title`) }}
          <select
            class="min-h-7 min-w-0 flex-1 border border-slate-300 rounded bg-transparent px-1 dark:border-slate-600 dark:bg-slate-900"
            :value="store.activeTitle ?? ''"
            @change="store.activeTitle = ($event.target as HTMLSelectElement).value || null"
          >
            <option value="">{{ t(`${k}.noTitle`) }}</option>
            <option v-for="id in quests.titles.value" :key="id" :value="id">{{ t(`data.quests.titles.${id}`) }}</option>
          </select>
        </label>
      </div>
    </template>

    <template #content>
      <div class="flex flex-col gap-2 pb-2" data-test="quest-panel">
        <h3 :class="heading">
          {{ t(`${k}.main`) }}
        </h3>
        <section v-if="chapter" class="border-2 border-brand-500 rounded-lg p-2">
          <div class="flex items-start gap-2">
            <div class="min-w-0 flex-1 text-sm font-extrabold">
              {{ chapterNumber }}. {{ t(`data.quests.chapter.${chapter.id}.title`) }}
            </div>
            <QuestRewardChips :reward="{ box: chapter.box }" />
            <button type="button" class="flex-none text-xs text-slate-500 underline" @click="quests.openDetail(`main:${chapter.id}`)">
              {{ t(`${k}.details`) }}
            </button>
          </div>
          <p class="my-1 text-xs text-slate-500 italic dark:text-slate-400">
            {{ t(`data.quests.chapter.${chapter.id}.note`) }}
          </p>
          <QuestStep
            v-for="step in chapter.steps"
            :key="step.id"
            :label="stepLabel(step)"
            :done="!!store.done[step.id]"
            :current="quests.current.value?.step.id === step.id"
            :optional="step.optional"
            :reward="quests.rewardOf(step.id)"
            :claimable="claimable.has(step.id)"
            :can-go="!!step.target"
            :blocked="step.target ? quests.blockedReason(step.target) : undefined"
            @go="quests.goStep(step)"
            @claim="quests.claim([step.id])"
          />
          <UiButton v-if="claimable.has(`chapter:${chapter.id}`)" class="mt-1" size="sm" variant="plain" tone="ok" block @click="quests.claim([`chapter:${chapter!.id}`])">
            {{ t(`${k}.claim`) }} · {{ t(`components.lootbox.tier.${chapter.box}`) }}
          </UiButton>
        </section>
        <p v-if="!quests.current.value" class="text-sm">
          {{ t(`${k}.allDone`) }}
        </p>
        <p v-if="pastClaims" class="text-xs text-emerald-700 dark:text-emerald-400">
          {{ t(`${k}.toClaim`, { n: pastClaims }, pastClaims) }}
        </p>

        <h3 :class="heading">
          {{ t(`${k}.followed`) }}
        </h3>
        <section v-for="book in followedBooks" :key="book.zone" :class="card">
          <button type="button" class="w-full flex items-center gap-2 text-left text-sm font-bold" @click="quests.openDetail(`book:${book.zone}`)">
            <span class="min-w-0 flex-1">{{ zoneName(book.zone) }}</span>
            <span class="text-xs text-slate-500 font-normal underline">{{ t(`${k}.details`) }}</span>
          </button>
          <QuestStep
            v-for="s in quests.stampsOf(book.zone)"
            :key="s.stamp"
            :label="s.label"
            :done="s.done"
            :can-go="s.stamp !== 'rarity' || !s.done"
            :blocked="quests.blockedReason({ kind: 'zone', zone: book.zone })"
            @go="quests.go({ kind: 'zone', zone: book.zone }, s.stamp === 'king')"
          />
          <button v-if="isFollowed(`book:${book.zone}`)" type="button" class="min-h-7 text-xs text-slate-500 underline" @click="store.toggleFollow(`book:${book.zone}`)">
            {{ t(`${k}.unfollow`) }}
          </button>
        </section>
        <section v-for="d in followedDiscoveries" :key="d.id" :class="card">
          <QuestStep
            class="!border-t-0"
            :label="t(`data.quests.discovery.${d.id.split(':')[1]}.title`)"
            :done="false"
            current
            :reward="quests.rewardOf(d.id)"
            can-go
            :blocked="quests.blockedReason(d.target)"
            @go="quests.go(d.target)"
          />
          <button v-if="isFollowed(d.id)" type="button" class="min-h-7 text-xs text-slate-500 underline" @click="store.toggleFollow(d.id)">
            {{ t(`${k}.unfollow`) }}
          </button>
        </section>
        <p class="text-[11px] text-slate-500 dark:text-slate-400">
          {{ t(`${k}.followHint`) }}
        </p>

        <template v-if="quests.arcVisible.value">
          <h3 :class="heading">
            {{ t(`${k}.arc.title`) }}
          </h3>
          <section :class="card">
            <div class="flex items-center gap-2">
              <div class="h-12 w-12 flex-none overflow-hidden">
                <CharacterImage id="ondejeune" alt="Ondéjeune" class="h-full w-full object-cover object-top" />
              </div>
              <p class="min-w-0 text-xs italic">
                {{ arcDone ? t(`data.quests.arc.after.${store.arcSide ?? 'ondejeune'}`) : t(`data.quests.arc.${arcIndex + 1}.line`) }}
              </p>
            </div>
            <QuestStep
              v-for="s in arcShown"
              :key="s.id"
              :label="t(`data.quests.arc.${s.n}.title`)"
              :done="!!store.done[s.id]"
              :current="s.n === arcIndex + 1"
              :reward="quests.rewardOf(s.id)"
              :claimable="claimable.has(s.id)"
              :can-go="s.n !== 3"
              :blocked="quests.blockedReason({ kind: 'zone', zone: 'village-veaux-du-gland' })"
              @go="quests.go({ kind: 'zone', zone: 'village-veaux-du-gland' })"
              @claim="quests.claim([s.id])"
            >
              <div v-if="s.n === 3 && s.n === arcIndex + 1" class="mt-1 flex flex-wrap gap-1">
                <UiButton size="xs" variant="tonal" @click="side('caillou')">
                  {{ t(`${k}.arc.caillou`) }}
                </UiButton>
                <UiButton size="xs" variant="tonal" @click="side('ondejeune')">
                  {{ t(`${k}.arc.ondejeune`) }}
                </UiButton>
              </div>
            </QuestStep>
          </section>
        </template>

        <!-- Séries -->
        <template v-if="quests.seriesList.value.length">
          <button type="button" class="min-h-9 flex items-center justify-between text-left" :aria-expanded="seriesOpen" @click="seriesOpen = !seriesOpen">
            <span :class="heading">{{ t(`${k}.series`, { done: seriesDone, total: quests.seriesList.value.length }) }}</span>
            <span class="i-carbon-chevron-down transition-transform" :class="seriesOpen && 'rotate-180'" />
          </button>
          <template v-if="seriesOpen">
            <section v-for="s in quests.seriesList.value" :key="s.series.id" :class="card">
              <QuestSeriesCard :id="s.series.id" />
              <button type="button" class="min-h-7 text-xs text-slate-500 underline" @click="quests.openDetail(`series:${s.series.id}`)">
                {{ t(`${k}.details`) }}
              </button>
            </section>
          </template>
        </template>

        <!-- Carnets -->
        <button type="button" class="min-h-9 flex items-center justify-between text-left" :aria-expanded="open === 'books'" @click="toggle('books')">
          <span :class="heading">{{ t(`${k}.books`, { done: quests.booksDone.value.length, total: zoneBooks.length }) }}</span>
          <span class="i-carbon-chevron-down transition-transform" :class="open === 'books' && 'rotate-180'" />
        </button>
        <template v-if="open === 'books'">
          <section v-for="book in sortedBooks" :key="book.zone" :class="card">
            <div class="flex items-center gap-2">
              <div class="min-w-0 flex-1 text-sm font-bold">
                {{ zoneName(book.zone) }}
              </div>
              <UiButton v-if="!bookDone(book)" size="xs" variant="tonal" :disabled="followFull && !isFollowed(`book:${book.zone}`)" @click="store.toggleFollow(`book:${book.zone}`)">
                {{ t(`${k}.${isFollowed(`book:${book.zone}`) ? 'unfollow' : 'follow'}`) }}
              </UiButton>
            </div>
            <p v-if="bookDone(book)" class="mt-1 text-xs">
              <b>{{ t(`${k}.headline`) }} :</b> {{ t(`data.quests.unes.${book.zone}`) }}
            </p>
            <QuestStep v-for="s in quests.stampsOf(book.zone)" v-else :key="s.stamp" :label="s.label" :done="s.done" />
          </section>
        </template>

        <!-- Découvertes -->
        <button type="button" class="min-h-9 flex items-center justify-between text-left" :aria-expanded="open === 'discoveries'" @click="toggle('discoveries')">
          <span :class="heading">{{ t(`${k}.discoveries`, { done: discoveriesDone, total: openDiscoveries.length }) }}</span>
          <span class="i-carbon-chevron-down transition-transform" :class="open === 'discoveries' && 'rotate-180'" />
        </button>
        <section v-if="open === 'discoveries'" :class="card">
          <QuestStep
            v-for="d in openDiscoveries"
            :key="d.id"
            :label="t(`data.quests.discovery.${d.id.split(':')[1]}.title`)"
            :done="!!store.done[d.id]"
            :reward="quests.rewardOf(d.id)"
            :claimable="claimable.has(d.id)"
            @claim="quests.claim([d.id])"
          >
            <div v-if="store.done[d.id]" class="text-[11px] italic">
              {{ t(`data.quests.discovery.${d.id.split(':')[1]}.react`) }}
            </div>
            <button v-else type="button" class="min-h-7 text-xs text-slate-500 underline disabled:opacity-40" :disabled="followFull && !isFollowed(d.id)" @click="store.toggleFollow(d.id)">
              {{ t(`${k}.${isFollowed(d.id) ? 'unfollow' : 'follow'}`) }}
            </button>
          </QuestStep>
        </section>

        <!-- Parcours -->
        <button type="button" class="min-h-9 flex items-center justify-between text-left" :aria-expanded="open === 'path'" @click="toggle('path')">
          <span :class="heading">{{ t(`${k}.path`) }}</span>
          <span class="i-carbon-chevron-down transition-transform" :class="open === 'path' && 'rotate-180'" />
        </button>
        <ol v-if="open === 'path'" :class="card">
          <li v-for="(c, i) in quests.chapters.value" :key="c.id" class="flex items-center gap-2 py-1 text-sm">
            <span class="w-5 text-right text-xs text-slate-500">{{ i + 1 }}.</span>
            <span class="min-w-0 flex-1">{{ i + 1 > chapterNumber + 1 ? '???' : t(`data.quests.chapter.${c.id}.title`) }}</span>
            <span v-if="chapterComplete(c, store.done)" class="i-carbon-checkmark-filled text-emerald-600" :aria-label="t(`${k}.done`)" />
          </li>
        </ol>
      </div>
    </template>
  </LayoutScrollablePanel>
</template>
