<script setup lang="ts">
/** Détails d'une quête, ouverte depuis la carte ou le panneau. */
import type { QuestTarget } from '~/type/quest'
import { ARC_VILLAGE, arcSteps, discoveries, questChapters } from '~/data/quests'

const { t } = useI18n()
const detail = useQuestDetailStore()
const quests = useQuests()
const store = quests.store
const k = 'components.quest.Panel'

const claimable = computed(() => new Set(quests.claimable.value))
const chapter = computed(() => questChapters.find(c => `main:${c.id}` === detail.id))
const bookZone = computed(() => detail.id?.startsWith('book:')
  ? detail.id.slice(5)
  : undefined)
const discovery = computed(() => discoveries.find(d => d.id === detail.id))
const discoveryKey = computed(() => discovery.value?.id.split(':')[1])
/** Village dont on liste les découvertes. */
const place = computed(() => detail.id?.startsWith('place:')
  ? detail.id.slice(6)
  : undefined)
const placeList = computed(() => place.value
  ? quests.discoveriesAt(place.value)
  : [])
const placeSeries = computed(() => place.value
  ? quests.placeQuests(place.value).series
  : [])
const seriesId = computed(() => detail.id?.startsWith('series:')
  ? detail.id.slice(7)
  : undefined)
const arc = computed(() => detail.id === 'arc')
const arcShown = computed(() => arcSteps
  .map((id, i) => ({ id, n: i + 1 }))
  .filter(s => s.n <= quests.arcStep.value + 1))

/** Identifiant que « Suivre » épingle (les secondaires seulement). */
const followId = computed(() => {
  if (bookZone.value && quests.stampsOf(bookZone.value).some(s => !s.done))
    return detail.id
  return discovery.value && !store.done[discovery.value.id]
    ? discovery.value.id
    : null
})

const title = computed(() => {
  if (chapter.value)
    return t(`data.quests.chapter.${chapter.value.id}.title`)
  if (bookZone.value) {
    const name = quests.zoneName(bookZone.value)
    return name
      ? t(name)
      : ''
  }
  if (discovery.value)
    return t(`data.quests.discovery.${discoveryKey.value}.title`)
  if (place.value) {
    const name = quests.zoneName(place.value)
    return name
      ? t(name)
      : ''
  }
  if (seriesId.value)
    return t(`data.questSeries.${seriesId.value}.title`)
  return arc.value
    ? t(`${k}.arc.title`)
    : ''
})

const kind = computed(() => {
  if (chapter.value)
    return t(`${k}.main`)
  if (bookZone.value)
    return t(`${k}.book`)
  if (seriesId.value || place.value)
    return t(`${k}.side`)
  return discovery.value
    ? t(`${k}.discovery`)
    : ''
})

function go(target: QuestTarget, king = false) {
  detail.close()
  quests.go(target, king)
}

function openPanel() {
  detail.close()
  const layout = useLayoutStore()
  const mobile = useMobileTabStore()
  store.tab = 'quests'
  if (useUIStore().isMobile) {
    layout.closeMap()
    if (mobile.current !== 'achievements')
      mobile.toggle('achievements')
  }
  else if (layout.sidebar.folded.achievements) {
    layout.foldSidebarTool('achievements')
  }
}
</script>

<template>
  <UiModal :model-value="!!detail.id" :title="title" size="sm" @update:model-value="detail.close()">
    <div class="flex flex-col gap-2" data-test="quest-detail">
      <p v-if="kind" class="text-[11px] text-slate-500 font-bold tracking-wide uppercase dark:text-slate-400">
        {{ kind }}
      </p>

      <template v-if="chapter">
        <div class="flex items-start gap-2">
          <p class="min-w-0 flex-1 text-sm italic">
            {{ t(`data.quests.chapter.${chapter.id}.note`) }}
          </p>
          <QuestRewardChips :reward="{ box: chapter.box }" />
        </div>
        <QuestStep
          v-for="step in chapter.steps"
          :key="step.id"
          :label="quests.stepText(step)"
          :done="!!store.done[step.id]"
          :current="quests.current.value?.step.id === step.id"
          :optional="step.optional"
          :reward="quests.rewardOf(step.id)"
          :claimable="claimable.has(step.id)"
          :can-go="!!step.target"
          :blocked="step.target ? quests.blockedReason(step.target) : undefined"
          @go="go(step.target!, step.target?.kind === 'zone' && !!step.target.king)"
          @claim="quests.claim([step.id])"
        />
      </template>

      <template v-else-if="bookZone">
        <p class="text-sm">
          {{ t(`${k}.bookHint`) }}
        </p>
        <QuestStep
          v-for="s in quests.stampsOf(bookZone)"
          :key="s.stamp"
          :label="s.label"
          :done="s.done"
          can-go
          :blocked="quests.blockedReason({ kind: 'zone', zone: bookZone })"
          @go="go({ kind: 'zone', zone: bookZone! }, s.stamp === 'king')"
        />
      </template>

      <template v-else-if="discovery">
        <p v-if="store.done[discovery.id]" class="text-sm italic">
          {{ t(`data.quests.discovery.${discoveryKey}.react`) }}
        </p>
        <QuestStep
          :label="title"
          :done="!!store.done[discovery.id]"
          current
          :reward="quests.rewardOf(discovery.id)"
          :claimable="claimable.has(discovery.id)"
          can-go
          :blocked="quests.blockedReason(discovery.target)"
          @go="go(discovery!.target)"
          @claim="quests.claim([discovery!.id])"
        />
      </template>

      <QuestSeriesCard v-else-if="seriesId" :id="seriesId" full @go="detail.close()" />

      <template v-else-if="place">
        <QuestSeriesCard v-for="s in placeSeries" :id="s.series.id" :key="s.series.id" @go="detail.close()" />
        <QuestStep
          v-for="d in placeList"
          :key="d.id"
          :label="t(`data.quests.discovery.${d.id.split(':')[1]}.title`)"
          :done="!!store.done[d.id]"
          :reward="quests.rewardOf(d.id)"
          :claimable="claimable.has(d.id)"
          can-go
          :blocked="quests.blockedReason(d.target)"
          @go="go(d.target)"
          @claim="quests.claim([d.id])"
        />
      </template>

      <template v-else-if="arc">
        <p class="text-sm italic">
          {{ quests.arcStep.value >= arcSteps.length
            ? t(`data.quests.arc.after.${store.arcSide ?? 'ondejeune'}`)
            : t(`data.quests.arc.${quests.arcStep.value + 1}.line`) }}
        </p>
        <QuestStep
          v-for="s in arcShown"
          :key="s.id"
          :label="t(`data.quests.arc.${s.n}.title`)"
          :done="!!store.done[s.id]"
          :current="s.n === quests.arcStep.value + 1"
          :reward="quests.rewardOf(s.id)"
          :claimable="claimable.has(s.id)"
          :can-go="s.n !== 3"
          :blocked="quests.blockedReason({ kind: 'zone', zone: ARC_VILLAGE })"
          @go="go({ kind: 'zone', zone: ARC_VILLAGE })"
          @claim="quests.claim([s.id])"
        />
      </template>
    </div>
    <template #footer>
      <div class="flex justify-end gap-2">
        <UiButton v-if="followId" variant="tonal" size="sm" @click="store.toggleFollow(followId!)">
          {{ t(`${k}.${store.followed.includes(followId) ? 'unfollow' : 'follow'}`) }}
        </UiButton>
        <UiButton variant="tonal" size="sm" @click="openPanel">
          {{ t(`${k}.openPanel`) }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
