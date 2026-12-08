<script setup lang="ts">
import type { BarSeat } from '~/stores/bar'
import type { BarConversation } from '~/type/bar'
import type { Character } from '~/type/character'
import type { VillageZoneId } from '~/type/zone'
import { barNames, hasBar } from '~/data/bar/bars'
import { josiane } from '~/data/bar/regulars'
import { buildBarDialog } from '~/utils/barDialog'

/**
 * Village bar: the patrons sit at the counter, the player picks one to talk
 * to. Talks give tips adapted to the player's progress, and the kings beaten
 * earlier come here to drown their defeat. Buying a round makes the player
 * drink and draws a gossip not heard yet.
 */
const panel = useMainPanelStore()
const zone = useZoneStore()
const bar = useBarStore()
const game = useGameStore()
const { t } = useI18n()

const villageId = computed(() => zone.current.id as VillageZoneId)
const title = computed(() => hasBar(villageId.value)
  ? t(barNames[villageId.value])
  : t('components.panel.Bar.title'))

/** Patrons of this bar, the most useful first. */
const seats = computed<BarSeat[]>(() => bar.seats(villageId.value))
const gossipProgress = computed(() => bar.gossipProgress(villageId.value))

/** Talk in progress: with a patron, or the gossip of a round. */
type Talk
  = | { kind: 'patron', id: string }
    | { kind: 'gossip', character: Character, conversation: BarConversation }
const talk = ref<Talk | null>(null)

const currentSeat = computed(() => {
  const current = talk.value
  return current?.kind === 'patron'
    ? seats.value.find(s => s.patron.id === current.id)
    : undefined
})

/** Who speaks first and what is said, for the dialog box. */
const currentDialog = computed(() => {
  const current = talk.value
  if (current?.kind === 'gossip')
    return { character: current.character, conversation: current.conversation, onFinish: backToCounter }
  const seat = currentSeat.value
  if (!seat)
    return null
  return {
    character: seat.patron.character,
    conversation: seat.conversation,
    onFinish: () => {
      bar.markHeard(seat.conversation.id)
      backToCounter()
    },
  }
})

const dialogTree = computed(() => {
  const dialog = currentDialog.value
  if (!dialog)
    return []
  return buildBarDialog(
    dialog.conversation,
    dialog.character,
    (key, params) => params
      ? t(key, { ...params })
      : t(key),
    {
      next: t('components.panel.Bar.next'),
      leave: t('components.panel.Bar.backToCounter'),
    },
    dialog.onFinish,
  )
})

/** Key of the dialog box: a new talk restarts it. */
const dialogKey = ref(0)
const counterRef = ref<HTMLElement | null>(null)
const listRef = ref<HTMLElement | null>(null)
/** Element to focus when the player is back at the counter. */
let returnFocus: string | null = null

async function restoreFocus() {
  await nextTick()
  const target = returnFocus === 'round'
    ? counterRef.value?.querySelector<HTMLElement>('[data-round]')
    : listRef.value?.querySelector<HTMLElement>(`[data-patron="${returnFocus}"] button`)
  target?.focus()
}

function talkTo(seat: BarSeat) {
  returnFocus = seat.patron.id
  dialogKey.value += 1
  talk.value = { kind: 'patron', id: seat.patron.id }
}

function buyRound() {
  const result = bar.buyRound(villageId.value)
  if (!result)
    return
  returnFocus = 'round'
  dialogKey.value += 1
  talk.value = result.gossip
    ? {
        kind: 'gossip',
        character: result.gossip.lines[0].speaker,
        conversation: { id: result.gossip.id, lines: result.gossip.lines },
      }
    : {
        kind: 'gossip',
        character: josiane,
        conversation: {
          id: 'all-heard',
          lines: [
            { text: 'components.panel.Bar.allHeard', speaker: josiane },
          ],
        },
      }
}

function backToCounter() {
  talk.value = null
  restoreFocus()
}

watch(villageId, () => {
  talk.value = null
})

function onExit() {
  panel.showVillage()
}
</script>

<template>
  <LayoutTitledPanel
    :title="title"
    :exit-text="t('components.panel.Bar.exit')"
    @exit="onExit"
  >
    <div class="tiny-scrollbar flex flex-1 flex-col items-center overflow-auto">
      <div v-if="currentDialog" class="w-full flex flex-1 flex-col items-center">
        <div class="max-w-xl w-full flex justify-start px-1">
          <UiButton
            variant="ghost"
            tone="neutral"
            size="sm"
            native-type="button"
            @click="backToCounter"
          >
            <span class="i-carbon:arrow-left" aria-hidden="true" />
            {{ t('components.panel.Bar.backToCounter') }}
          </UiButton>
        </div>
        <DialogBox
          :key="dialogKey"
          :character="currentDialog.character"
          :dialog-tree="dialogTree"
          :play-character-track="false"
          keep-music-on-exit
          orientation="col"
        />
      </div>
      <div v-else class="max-w-2xl w-full flex flex-col gap-2 p-1" md="gap-3 p-2">
        <section
          ref="counterRef"
          class="flex flex-wrap items-center gap-2 border border-amber-300 rounded-2xl bg-amber-50 p-2 dark:border-amber-700 dark:bg-amber-950/40"
          :aria-label="t('components.panel.Bar.counter')"
        >
          <span class="h-12 w-12 flex shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">
            <span class="i-game-icons:beer-stein h-7 w-7" aria-hidden="true" />
          </span>
          <span class="min-w-0 flex flex-1 flex-col">
            <span class="text-base font-bold leading-tight">{{ t('components.panel.Bar.roundTitle') }}</span>
            <span class="text-xs text-gray-600 leading-snug dark:text-gray-300">
              {{ t('components.panel.Bar.roundHint', gossipProgress) }}
            </span>
          </span>
          <UiButton
            data-round
            native-type="button"
            class="flex items-center gap-1"
            :disabled="!bar.canAffordRound"
            :aria-describedby="bar.canAffordRound ? undefined : 'bar-round-poor'"
            @click="buyRound"
          >
            {{ t('components.panel.Bar.buyRound') }}
            <UiCurrencyAmount :amount="bar.roundPrice" currency="shlagidolar" />
          </UiButton>
          <p
            v-if="!bar.canAffordRound"
            id="bar-round-poor"
            class="w-full text-right text-xs text-red-600 dark:text-red-400"
          >
            {{ t('components.panel.Bar.tooPoor', { missing: Math.ceil(bar.roundPrice - game.shlagidolar) }) }}
          </p>
        </section>
        <p class="text-center text-sm text-gray-600 dark:text-gray-300">
          {{ t('components.panel.Bar.intro') }}
        </p>
        <ul ref="listRef" class="grid gap-2" md="grid-cols-2 gap-3" :aria-label="t('components.panel.Bar.patrons')">
          <li v-for="seat in seats" :key="seat.patron.id" :data-patron="seat.patron.id">
            <BarPatronCard
              :character="seat.patron.character"
              :teaser="t(seat.patron.teaser)"
              :relevant="seat.relevant"
              :unheard="seat.unheard"
              @talk="talkTo(seat)"
            />
          </li>
        </ul>
      </div>
    </div>
  </LayoutTitledPanel>
</template>
