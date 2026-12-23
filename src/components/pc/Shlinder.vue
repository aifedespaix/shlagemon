<script setup lang="ts">
import type { ShlinderProfile } from '~/data/pc/shlinder'
import type { ShlinderReply } from '~/stores/shlinder'
import type { Character } from '~/type/character'
import type { VillageZoneId } from '~/type/zone'
import { shlinderBanned, shlinderProfiles } from '~/data/pc/shlinder'

/**
 * Shlinder, the dating app of the cybercafé: a deck of profiles to swipe, then
 * a short conversation with each match, which usually ends badly.
 */
const props = defineProps<{
  villageId: VillageZoneId
}>()

const { t } = useI18n()
const store = useShlinderStore()
const bar = useBarStore()
const sfx = usePcSfx()

/** Horizontal distance (px) past which a released card is swiped. */
const SWIPE_DISTANCE = 90

const tab = ref<'discover' | 'matches'>('discover')

type Card = { kind: 'profile', id: string, profile: ShlinderProfile } | { kind: 'banned', id: string, character: Character }

const unlocked = computed(() => {
  const ctx = bar.context(props.villageId)
  return shlinderProfiles.filter(p => p.isUnlocked(ctx))
})
/** Profiles that ignored a like this visit: they go to the bottom of the deck. */
const ignored = ref<string[]>([])

const deck = computed<Card[]>(() => {
  const cards: Card[] = unlocked.value
    .filter(p => !store.matches[p.character.id] && !store.passed[p.character.id])
    .map(profile => ({ kind: 'profile', id: profile.character.id, profile }))
  // Suspended accounts slip in after the second profile.
  cards.splice(2, 0, ...shlinderBanned
    .filter(c => !store.passed[c.id])
    .map(character => ({ kind: 'banned' as const, id: character.id, character })))
  const rank = (card: Card) => ignored.value.indexOf(card.id)
  return cards.sort((a, b) => rank(a) - rank(b))
})
const card = computed(() => deck.value[0])
const character = computed(() => {
  const current = card.value
  if (!current)
    return undefined
  return current.kind === 'profile'
    ? current.profile.character
    : current.character
})

function portrait(c: Character): string {
  return `/characters/${c.id}/${c.id}-w512`
}

function text(id: string, field: string): string {
  return t(`data.pc.shlinder.profiles.${id}.${field}`)
}

/** Profile of a fresh match, shown over the deck. */
const celebrated = ref<Character | null>(null)
const notice = ref('')
/** Horizontal offset of the card under the finger. */
const drag = ref(0)

function swipe(liked: boolean) {
  const current = card.value
  if (!current || celebrated.value)
    return
  notice.value = ''
  drag.value = 0
  if (current.kind === 'banned' || !liked) {
    store.pass(current.id)
    return
  }
  const { profile } = current
  if (profile.drunkOnly && bar.drunkLevel === 0) {
    ignored.value = [
      ...ignored.value.filter(id => id !== current.id),
      current.id,
    ]
    notice.value = t('components.pc.Shlinder.noMatch', { name: profile.character.name })
    return
  }
  store.like(current.id)
  celebrated.value = profile.character
  sfx.play('pcNotify')
}

/* ---------- Drag ---------- */

let dragStart: number | null = null

function onPointerDown(event: PointerEvent) {
  if (event.button !== 0)
    return
  dragStart = event.clientX;
  (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId)
}
function onPointerMove(event: PointerEvent) {
  if (dragStart !== null)
    drag.value = event.clientX - dragStart
}
function onPointerUp() {
  if (dragStart === null)
    return
  dragStart = null
  if (Math.abs(drag.value) >= SWIPE_DISTANCE)
    swipe(drag.value > 0)
  drag.value = 0
}
function onPointerCancel() {
  dragStart = null
  drag.value = 0
}

/* ---------- Matches ---------- */

const matched = computed(() => shlinderProfiles
  .filter(p => store.matches[p.character.id])
  .sort((a, b) => store.matches[b.character.id] - store.matches[a.character.id]))
const unanswered = computed(() => matched.value.filter(p => !store.replies[p.character.id]).length)

const openId = ref<string | null>(null)
const open = computed(() => matched.value.find(p => p.character.id === openId.value))
const choices: readonly ShlinderReply[] = ['a', 'b']

function write(id: string) {
  celebrated.value = null
  tab.value = 'matches'
  openId.value = id
}

function show(next: 'discover' | 'matches') {
  tab.value = next
  openId.value = null
  notice.value = ''
}
</script>

<template>
  <div class="relative h-full min-h-0 flex flex-col bg-rose-50 text-gray-900 dark:bg-gray-900 dark:text-gray-100">
    <nav class="flex shrink-0 border-b border-rose-200 bg-white dark:border-gray-700 dark:bg-gray-800">
      <button
        v-for="name in (['discover', 'matches'] as const)"
        :key="name"
        type="button"
        class="h-10 flex flex-1 items-center justify-center gap-1.5 border-b-2 text-sm font-bold focus-visible:outline-2 focus-visible:outline-rose-500 -outline-offset-2"
        :class="tab === name ? 'border-rose-500 text-rose-600 dark:text-rose-400' : 'border-transparent text-gray-500 dark:text-gray-400'"
        :aria-pressed="tab === name"
        @click="show(name)"
      >
        {{ t(`components.pc.Shlinder.${name}`) }}
        <span v-if="name === 'matches' && unanswered" class="min-w-5 rounded-full bg-rose-600 px-1 text-xs text-white">{{ unanswered }}</span>
      </button>
    </nav>

    <!-- Deck -->
    <section
      v-if="tab === 'discover'"
      class="mx-auto max-w-sm min-h-0 w-full flex flex-1 flex-col gap-2 p-2 outline-none"
      tabindex="0"
      :aria-label="t('components.pc.Shlinder.swipeHint')"
      @keydown.left.prevent="swipe(false)"
      @keydown.right.prevent="swipe(true)"
    >
      <p v-if="notice" class="shrink-0 rounded-lg bg-amber-100 px-2 py-1 text-center text-xs text-amber-900 dark:bg-amber-900/50 dark:text-amber-100" role="status">
        {{ notice }}
      </p>

      <article
        v-if="card && character"
        :key="card.id"
        class="relative min-h-0 flex flex-1 flex-col cursor-grab touch-pan-y select-none overflow-hidden rounded-2xl bg-gray-800 text-white shadow-lg active:cursor-grabbing"
        :style="{ transform: drag ? `translateX(${drag}px) rotate(${drag / 24}deg)` : undefined }"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerCancel"
      >
        <picture class="min-h-0 flex-1">
          <source :srcset="`${portrait(character)}.avif`" type="image/avif">
          <img
            v-if="!character.icon"
            :src="`${portrait(character)}.webp`"
            :alt="character.name"
            draggable="false"
            class="h-full w-full object-cover object-top"
            :class="card.kind === 'banned' ? 'grayscale blur-sm' : ''"
          >
          <span v-else class="h-full w-full flex items-center justify-center">
            <span class="h-24 w-24" :class="character.icon" aria-hidden="true" />
          </span>
        </picture>
        <span v-if="drag > 30" class="absolute left-3 top-3 border-3 border-green-400 rounded-lg px-2 text-2xl text-green-400 font-black -rotate-12" aria-hidden="true">♥</span>
        <span v-if="drag < -30" class="absolute right-3 top-3 rotate-12 border-3 border-red-400 rounded-lg px-2 text-2xl text-red-400 font-black" aria-hidden="true">✕</span>

        <div v-if="card.kind === 'profile'" class="tiny-scrollbar max-h-1/2 shrink-0 overflow-y-auto p-3">
          <h3 class="text-lg font-black leading-tight">
            {{ t('components.pc.Shlinder.age', { name: character.name, age: card.profile.age }) }}
          </h3>
          <p class="text-xs text-white/70">
            {{ text(card.id, 'job') }} · {{ text(card.id, 'distance') }}
          </p>
          <p class="my-1 flex gap-1">
            <ShlagemonType v-for="type in card.profile.types" :key="type.id" :value="type" />
          </p>
          <p class="text-sm leading-snug">
            {{ text(card.id, 'bio') }}
          </p>
        </div>
        <div v-else class="shrink-0 p-3">
          <h3 class="text-lg font-black leading-tight">
            {{ character.name }}
          </h3>
          <p class="text-xs text-red-300 font-bold uppercase">
            {{ t('components.pc.Shlinder.banned') }}
          </p>
          <p class="mt-1 text-sm leading-snug">
            {{ t(`data.pc.shlinder.banned.${card.id}`) }}
          </p>
        </div>
      </article>

      <div v-else class="flex flex-1 flex-col items-center justify-center gap-2 text-center">
        <span class="i-mdi:emoticon-poop h-14 w-14 text-rose-400" aria-hidden="true" />
        <h3 class="text-lg font-black">
          {{ t('components.pc.Shlinder.emptyTitle') }}
        </h3>
        <p class="max-w-64 text-sm text-gray-600 dark:text-gray-400">
          {{ t('components.pc.Shlinder.emptyText') }}
        </p>
        <button
          v-if="Object.keys(store.passed).length"
          type="button"
          class="rounded-full bg-rose-600 px-4 py-2 text-sm text-white font-bold hover:bg-rose-700 focus-visible:outline-2 focus-visible:outline-rose-500"
          @click="store.replayPassed()"
        >
          {{ t('components.pc.Shlinder.replay') }}
        </button>
      </div>

      <div v-if="card" class="flex shrink-0 justify-center gap-6">
        <button
          v-if="card.kind === 'banned'"
          type="button"
          class="h-12 rounded-full bg-gray-600 px-6 text-sm text-white font-bold focus-visible:outline-2 focus-visible:outline-rose-500"
          @click="swipe(false)"
        >
          {{ t('components.pc.Shlinder.next') }}
        </button>
        <template v-else>
          <button
            type="button"
            class="h-12 w-12 flex items-center justify-center border-2 border-red-500 rounded-full bg-white text-red-500 shadow active:scale-95 dark:bg-gray-800 focus-visible:outline-2 focus-visible:outline-red-500"
            :aria-label="t('components.pc.Shlinder.pass')"
            @click="swipe(false)"
          >
            <span class="i-mdi:close-thick h-6 w-6" aria-hidden="true" />
          </button>
          <button
            type="button"
            class="h-12 w-12 flex items-center justify-center border-2 border-green-600 rounded-full bg-white text-green-600 shadow active:scale-95 dark:bg-gray-800 focus-visible:outline-2 focus-visible:outline-green-600"
            :aria-label="t('components.pc.Shlinder.like')"
            @click="swipe(true)"
          >
            <span class="i-mdi:heart h-6 w-6" aria-hidden="true" />
          </button>
        </template>
      </div>
    </section>

    <!-- Conversation -->
    <section v-else-if="open" class="min-h-0 flex flex-1 flex-col">
      <header class="flex shrink-0 items-center gap-2 border-b border-rose-200 bg-white px-2 py-1.5 dark:border-gray-700 dark:bg-gray-800">
        <button
          type="button"
          class="h-9 w-9 flex items-center justify-center rounded-full hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-rose-500 dark:hover:bg-white/10"
          :aria-label="t('components.pc.Shlinder.back')"
          @click="openId = null"
        >
          <span class="i-carbon:arrow-left h-5 w-5" aria-hidden="true" />
        </button>
        <PcAvatar :character="open.character" class="h-9 w-9" />
        <h3 class="truncate text-sm font-bold">
          {{ open.character.name }}
        </h3>
      </header>
      <ul class="tiny-scrollbar min-h-0 flex flex-1 flex-col gap-2 overflow-y-auto p-3 text-sm" aria-live="polite">
        <li class="max-w-4/5 self-start rounded-2xl rounded-bl-sm bg-white px-3 py-2 shadow-sm dark:bg-gray-700">
          {{ text(open.character.id, 'opener') }}
        </li>
        <template v-if="store.replies[open.character.id]">
          <li class="max-w-4/5 self-end rounded-2xl rounded-br-sm bg-rose-600 px-3 py-2 text-white">
            {{ text(open.character.id, `${store.replies[open.character.id]}.say`) }}
          </li>
          <li class="max-w-4/5 self-start rounded-2xl rounded-bl-sm bg-white px-3 py-2 shadow-sm dark:bg-gray-700">
            {{ text(open.character.id, `${store.replies[open.character.id]}.reply`) }}
          </li>
          <li class="self-center text-center text-xs text-gray-500 dark:text-gray-400">
            {{ t('components.pc.Shlinder.dead') }}
          </li>
        </template>
      </ul>
      <div v-if="!store.replies[open.character.id]" class="flex shrink-0 flex-col gap-1.5 border-t border-rose-200 bg-white p-2 dark:border-gray-700 dark:bg-gray-800">
        <button
          v-for="choice in choices"
          :key="choice"
          type="button"
          class="border border-rose-300 rounded-full px-3 py-2 text-sm text-rose-700 font-medium dark:border-rose-700 hover:bg-rose-50 dark:text-rose-300 focus-visible:outline-2 focus-visible:outline-rose-500 dark:hover:bg-white/5"
          @click="store.reply(open.character.id, choice)"
        >
          {{ text(open.character.id, `${choice}.say`) }}
        </button>
      </div>
    </section>

    <!-- Matches -->
    <section v-else class="tiny-scrollbar min-h-0 flex-1 overflow-y-auto">
      <p v-if="!matched.length" class="p-4 text-center text-sm text-gray-500 dark:text-gray-400">
        {{ t('components.pc.Shlinder.noMatches') }}
      </p>
      <ul>
        <li v-for="{ character: who } in matched" :key="who.id">
          <button
            type="button"
            class="w-full flex items-center gap-3 border-b border-rose-100 bg-white px-3 py-2 text-left dark:border-gray-700 dark:bg-gray-800 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-rose-500 -outline-offset-2 dark:hover:bg-gray-700"
            @click="openId = who.id"
          >
            <PcAvatar :character="who" class="h-11 w-11" />
            <span class="min-w-0 flex flex-1 flex-col">
              <span class="truncate text-sm font-bold">{{ who.name }}</span>
              <span class="truncate text-xs text-gray-500 dark:text-gray-400">
                {{ text(who.id, store.replies[who.id] ? `${store.replies[who.id]}.reply` : 'opener') }}
              </span>
            </span>
            <span
              class="shrink-0 text-[10px] font-bold uppercase"
              :class="store.replies[who.id] ? 'text-gray-400' : 'text-rose-600 dark:text-rose-400'"
            >
              {{ t(`components.pc.Shlinder.${store.replies[who.id] ? 'answered' : 'newMatch'}`) }}
            </span>
          </button>
        </li>
      </ul>
    </section>

    <!-- It's a match -->
    <div
      v-if="celebrated"
      class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-rose-700/95 p-4 text-center text-white"
      role="dialog"
      :aria-label="t('components.pc.Shlinder.itsAMatch')"
    >
      <h3 class="text-3xl font-black italic">
        {{ t('components.pc.Shlinder.itsAMatch') }}
      </h3>
      <PcAvatar :character="celebrated" class="h-28 w-28" />
      <p class="max-w-64 text-sm">
        {{ t('components.pc.Shlinder.itsAMatchText', { name: celebrated.name }) }}
      </p>
      <button type="button" class="rounded-full bg-white px-6 py-2 text-sm text-rose-700 font-bold focus-visible:outline-2 focus-visible:outline-white" @click="write(celebrated.id)">
        {{ t('components.pc.Shlinder.write') }}
      </button>
      <button type="button" class="text-sm underline focus-visible:outline-2 focus-visible:outline-white" @click="celebrated = null">
        {{ t('components.pc.Shlinder.keep') }}
      </button>
    </div>
  </div>
</template>
