<script setup lang="ts">
import type { VillageZoneId } from '~/type/zone'
import type { ChatMessage } from '~/utils/pcChat'
import { barPatrons } from '~/data/bar/patrons'
import { etronDecision } from '~/data/etronDecisions'

/**
 * Shlag Messenger: the contacts who wrote to the player, the counter's group
 * chat, and the conversation open on the right (or alone on narrow screens).
 */
const props = defineProps<{
  /** Village of the cybercafé, for the gossips and the drinks. */
  villageId: VillageZoneId
  /** Chat to open first: a patron id or `group`. */
  initial?: string | null
}>()

/** Contact open: a patron id, `group` for the counter, or none. */
const selected = ref<string | null>(null)

const GROUP = 'group'
const { t } = useI18n()
const { fmt } = useNumberFormat()
const bar = useBarStore()
const audio = useAudioStore()
const game = useGameStore()
const chatTime = useChatTime()
const market = useEtronStore()

const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root)
/** One pane at a time on narrow windows. */
const narrow = computed(() => width.value > 0 && width.value < 560)

/** Messages of the market that ask for an answer, newest first. */
const pcApps = usePcAppsStore()
const decisionRows = computed(() => (pcApps.isOpen('etron')
  ? market.decisions
  : [])
  .map(entry => ({
    entry,
    def: etronDecision(entry.id),
  }))
  .filter(row => row.def?.channel === 'message')
  .reverse())
const DECISION = 'decision:'
const openDecision = computed(() => decisionRows.value.find(row => `${DECISION}${row.entry.id}:${row.entry.at}` === selected.value))

const contact = computed(() => bar.contacts.find(c => c.patron.id === selected.value))

/** Bubbles of the open chat. */
const messages = computed<readonly ChatMessage[]>(() => {
  if (selected.value === GROUP)
    return bar.groupMessages
  return selected.value
    ? bar.thread(selected.value)
    : []
})

/** Index of the first bubble not read yet, fixed when the chat opens. */
const revealFrom = ref(0)
/** Key of the chat component: a chat opened again starts over. */
const openKey = ref(0)

function open(id: string) {
  if (id.startsWith(DECISION)) {
    selected.value = id
    return
  }
  // What arrived before the chat opens is history: it shows at once. Only
  // what arrives while it is open plays the typing indicator.
  revealFrom.value = id === GROUP
    ? bar.groupMessages.length
    : bar.thread(id).length
  openKey.value += 1
  selected.value = id
}

onMounted(() => {
  if (props.initial)
    open(props.initial)
})

defineExpose({ open })

/** Replies offered in the open chat. */
const choices = computed(() => {
  const id = contact.value?.pendingId
  if (!id || bar.answers[id])
    return []
  return bar.conversation(id)?.choices?.map(c => ({ label: c.label, say: c.say ?? c.label })) ?? []
})

function choose(index: number) {
  const id = contact.value?.pendingId
  if (id)
    bar.answer(id, index)
}

function onIdle() {
  if (selected.value === GROUP) {
    bar.markGroupRead()
    return
  }
  if (selected.value)
    bar.markAsidesRead(selected.value)
  const id = contact.value?.pendingId
  if (!id)
    return
  const hasChoices = !!bar.conversation(id)?.choices?.length
  if (!hasChoices || bar.answers[id])
    bar.markHeard(id)
}

const gossipProgress = computed(() => bar.gossipProgress(props.villageId))

function orderRound() {
  if (!bar.buyRound(props.villageId))
    return
  // Glasses touch, then the potion's gulp, lower and slower: it is alcohol.
  audio.playSynthSfx('barClink', 'pcSystem')
  audio.playSfx('items-passive-potion', { rate: 0.72, category: 'pcSystem' })
  setTimeout(() => audio.playSfx('items-passive-potion', { rate: 0.6, category: 'pcSystem' }), 420)
}

const lastGroupAt = computed(() => bar.groupMessages.at(-1)?.at)
const chatTitle = computed(() => selected.value === GROUP
  ? t('components.pc.Messenger.group')
  : contact.value?.patron.character.name ?? '')

/** Patron of the open chat, when it is not the group. */
const openPatron = computed(() => barPatrons.find(p => p.id === selected.value))
</script>

<template>
  <div ref="root" class="h-full min-h-0 flex bg-white dark:bg-gray-800">
    <nav
      v-show="!narrow || !selected"
      class="tiny-scrollbar min-h-0 flex flex-col overflow-y-auto border-r border-gray-200 dark:border-gray-700"
      :class="narrow ? 'w-full' : 'w-64 shrink-0'"
      :aria-label="t('components.pc.Messenger.contacts')"
    >
      <ul class="flex flex-col">
        <li>
          <button
            type="button"
            class="w-full flex items-center gap-2 px-2 py-2 text-left transition-colors hover:bg-amber-50 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-amber-900/30 focus-visible:-outline-offset-2"
            :class="selected === GROUP ? 'bg-amber-100 dark:bg-amber-900/40' : ''"
            :aria-current="selected === GROUP ? 'true' : undefined"
            @click="open(GROUP)"
          >
            <span class="h-10 w-10 flex shrink-0 items-center justify-center rounded-full bg-amber-200 text-amber-800 dark:bg-amber-800 dark:text-amber-100">
              <span class="i-game-icons:beer-stein h-6 w-6" aria-hidden="true" />
            </span>
            <span class="min-w-0 flex flex-1 flex-col">
              <span class="truncate text-sm font-bold">{{ t('components.pc.Messenger.group') }}</span>
              <span class="truncate text-xs text-gray-500 dark:text-gray-400">{{ t('components.pc.Messenger.groupStatus') }}</span>
            </span>
            <span class="flex flex-col items-end gap-1">
              <span v-if="lastGroupAt" class="text-[10px] text-gray-500 dark:text-gray-400">{{ chatTime.short(lastGroupAt) }}</span>
              <span v-if="bar.groupUnread" class="min-w-5 rounded-full bg-blue-600 px-1.5 text-center text-[11px] text-white font-bold">
                {{ bar.groupUnread }}<span class="sr-only"> {{ t('components.pc.Messenger.unread') }}</span>
              </span>
            </span>
          </button>
        </li>
        <li v-for="{ entry, def } in decisionRows" :key="`${DECISION}${entry.id}:${entry.at}`">
          <button
            type="button"
            class="w-full flex items-center gap-2 px-2 py-2 text-left transition-colors hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-blue-900/30 focus-visible:-outline-offset-2"
            :class="selected === `${DECISION}${entry.id}:${entry.at}` ? 'bg-blue-100 dark:bg-blue-900/40' : ''"
            :aria-current="selected === `${DECISION}${entry.id}:${entry.at}` ? 'true' : undefined"
            @click="open(`${DECISION}${entry.id}:${entry.at}`)"
          >
            <PcAvatar :character="def!.from" online class="h-10 w-10" />
            <span class="min-w-0 flex flex-1 flex-col">
              <span class="truncate text-sm" :class="entry.choice === undefined ? 'font-bold' : 'font-semibold'">{{ def!.from.name }}</span>
              <span class="truncate text-xs text-gray-500 italic dark:text-gray-400">
                <span v-if="entry.choice !== undefined" class="i-carbon:checkmark-filled mr-0.5 inline-block align-[-2px] text-emerald-600 dark:text-emerald-400" :aria-label="t('components.pc.Messenger.answered')" role="img" />
                {{ t('components.pc.Messenger.market') }}
              </span>
            </span>
            <span class="flex flex-col items-end gap-1">
              <span class="text-[10px] text-gray-500 dark:text-gray-400">{{ chatTime.short(entry.at) }}</span>
              <span v-if="entry.choice === undefined" class="h-2.5 w-2.5 rounded-full bg-blue-600" role="img" :aria-label="t('components.pc.Messenger.unread')" />
            </span>
          </button>
        </li>
        <li v-for="c in bar.contacts" :key="c.patron.id">
          <button
            type="button"
            class="w-full flex items-center gap-2 px-2 py-2 text-left transition-colors hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-blue-900/30 focus-visible:-outline-offset-2"
            :class="selected === c.patron.id ? 'bg-blue-100 dark:bg-blue-900/40' : ''"
            :aria-current="selected === c.patron.id ? 'true' : undefined"
            @click="open(c.patron.id)"
          >
            <PcAvatar :character="c.patron.character" online class="h-10 w-10" />
            <span class="min-w-0 flex flex-1 flex-col">
              <span class="truncate text-sm" :class="c.pendingId || c.freshAsides ? 'font-bold' : 'font-semibold'">{{ c.patron.character.name }}</span>
              <span class="truncate text-xs text-gray-500 italic dark:text-gray-400">{{ t(c.patron.teaser) }}</span>
            </span>
            <span class="flex flex-col items-end gap-1">
              <span class="text-[10px] text-gray-500 dark:text-gray-400">{{ chatTime.short(c.lastAt) }}</span>
              <span
                v-if="c.pendingId && c.relevant"
                class="i-carbon:idea h-4 w-4 text-amber-500"
                role="img"
                :aria-label="t('components.pc.Messenger.tip')"
              />
              <span
                v-else-if="c.pendingId || c.freshAsides"
                class="h-2.5 w-2.5 rounded-full bg-blue-600"
                role="img"
                :aria-label="t('components.pc.Messenger.unread')"
              />
            </span>
          </button>
        </li>
      </ul>
    </nav>
    <section
      v-if="openDecision"
      class="min-w-0 flex flex-1 flex-col"
      :aria-label="openDecision.def!.from.name"
    >
      <header class="flex items-center gap-2 border-b border-gray-200 from-blue-600 to-sky-500 bg-gradient-to-r px-2 py-1.5 text-white dark:border-gray-700">
        <button
          v-if="narrow"
          type="button"
          class="h-8 w-8 flex items-center justify-center rounded-full hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
          :aria-label="t('components.pc.Messenger.back')"
          @click="selected = null"
        >
          <span class="i-carbon:arrow-left h-5 w-5" aria-hidden="true" />
        </button>
        <PcAvatar :character="openDecision.def!.from" online class="h-8 w-8" />
        <span class="truncate text-sm font-bold">{{ openDecision.def!.from.name }}</span>
      </header>
      <div class="tiny-scrollbar min-h-0 flex-1 overflow-y-auto p-3">
        <PcEtronDecision :entry="openDecision.entry" />
      </div>
    </section>
    <section
      v-else-if="selected"
      v-show="!narrow || selected"
      class="min-w-0 flex flex-1 flex-col"
      :aria-label="chatTitle"
    >
      <header class="flex items-center gap-2 border-b border-gray-200 from-blue-600 to-sky-500 bg-gradient-to-r px-2 py-1.5 text-white dark:border-gray-700">
        <button
          v-if="narrow"
          type="button"
          class="h-8 w-8 flex items-center justify-center rounded-full hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
          :aria-label="t('components.pc.Messenger.back')"
          @click="selected = null"
        >
          <span class="i-carbon:arrow-left h-5 w-5" aria-hidden="true" />
        </button>
        <PcAvatar v-if="openPatron" :character="openPatron.character" online class="h-8 w-8" />
        <span v-else class="i-game-icons:beer-stein h-7 w-7" aria-hidden="true" />
        <span class="min-w-0 flex flex-col">
          <span class="truncate text-sm font-bold">{{ chatTitle }}</span>
          <span v-if="openPatron" class="truncate text-[11px] opacity-90">{{ t(openPatron.teaser) }}</span>
        </span>
      </header>
      <PcChat
        :key="openKey"
        :messages="messages"
        :reveal-from="revealFrom"
        :choices="choices"
        :label="chatTitle"
        @choose="choose"
        @idle="onIdle"
      >
        <template v-if="selected === GROUP" #composer>
          <div class="flex flex-wrap items-center gap-2">
            <span class="min-w-0 flex-1 text-xs text-gray-600 dark:text-gray-300">
              {{ t('components.pc.Messenger.roundHint', gossipProgress) }}
            </span>
            <UiButton
              native-type="button"
              class="flex items-center gap-1"
              :disabled="!bar.canAffordRound"
              :aria-describedby="bar.canAffordRound ? undefined : 'pc-round-poor'"
              @click="orderRound"
            >
              <span class="i-game-icons:beer-stein" aria-hidden="true" />
              {{ t('components.pc.Messenger.order') }}
              <UiCurrencyAmount :amount="bar.roundPrice" currency="shlagidolar" />
            </UiButton>
            <p
              v-if="!bar.canAffordRound"
              id="pc-round-poor"
              class="w-full text-right text-xs text-red-600 dark:text-red-400"
            >
              {{ t('components.pc.Messenger.tooPoor', { missing: fmt(Math.ceil(bar.roundPrice - game.shlagidolar)) }) }}
            </p>
          </div>
        </template>
      </PcChat>
    </section>
    <div
      v-else-if="!narrow"
      class="flex flex-1 flex-col items-center justify-center gap-2 p-4 text-center text-sm text-gray-500 dark:text-gray-400"
    >
      <span class="i-carbon:chat h-10 w-10 opacity-50" aria-hidden="true" />
      {{ t('components.pc.Messenger.pick') }}
    </div>
  </div>
</template>
