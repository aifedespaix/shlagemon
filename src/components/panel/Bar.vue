<script setup lang="ts">
import type { BarSeat } from '~/stores/bar'
import type { VillageZoneId } from '~/type/zone'
import { barNames, hasBar } from '~/data/bar/bars'
import { buildBarDialog } from '~/utils/barDialog'

/**
 * Village bar: the patrons sit at the counter, the player picks one to talk
 * to. Talks give tips adapted to the player's progress, and the kings beaten
 * earlier come here to drown their defeat.
 */
const panel = useMainPanelStore()
const zone = useZoneStore()
const bar = useBarStore()
const { t } = useI18n()

const villageId = computed(() => zone.current.id as VillageZoneId)
const title = computed(() => hasBar(villageId.value)
  ? t(barNames[villageId.value])
  : t('components.panel.Bar.title'))

/** Patrons of this bar, the most useful first. */
const seats = computed<BarSeat[]>(() => bar.seats(villageId.value))
/** Patron the player talks to, `null` at the counter. */
const talkingTo = ref<string | null>(null)
const currentSeat = computed(() => seats.value.find(s => s.patron.id === talkingTo.value))

const dialogTree = computed(() => {
  const seat = currentSeat.value
  if (!seat)
    return []
  return buildBarDialog(
    seat.conversation,
    seat.patron.character,
    (key, params) => params
      ? t(key, { ...params })
      : t(key),
    {
      next: t('components.panel.Bar.next'),
      leave: t('components.panel.Bar.backToCounter'),
    },
    () => finishTalk(seat),
  )
})

const listRef = ref<HTMLElement | null>(null)

/** Bring the focus back to a patron's card after a talk. */
async function focusPatron(id: string) {
  await nextTick()
  listRef.value
    ?.querySelector<HTMLElement>(`[data-patron="${id}"] button`)
    ?.focus()
}

function talk(seat: BarSeat) {
  talkingTo.value = seat.patron.id
}

function finishTalk(seat: BarSeat) {
  bar.markHeard(seat.conversation.id)
  backToCounter()
}

function backToCounter() {
  const id = talkingTo.value
  talkingTo.value = null
  if (id)
    focusPatron(id)
}

watch(villageId, () => {
  talkingTo.value = null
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
      <div v-if="currentSeat" class="w-full flex flex-1 flex-col items-center">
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
          :key="currentSeat.conversation.id"
          :character="currentSeat.patron.character"
          :dialog-tree="dialogTree"
          :play-character-track="false"
          keep-music-on-exit
          orientation="col"
        />
      </div>
      <div v-else class="max-w-2xl w-full flex flex-col gap-2 p-1" md="gap-3 p-2">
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
              @talk="talk(seat)"
            />
          </li>
        </ul>
      </div>
    </div>
  </LayoutTitledPanel>
</template>
