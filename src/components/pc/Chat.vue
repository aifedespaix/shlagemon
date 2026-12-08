<script setup lang="ts">
import type { ChatMessage } from '~/utils/pcChat'
import { sameDay } from '~/utils/pcChat'

/**
 * A chat window's history: bubbles grouped by day. What arrived before the
 * chat opened is shown at once; what arrives while it is open comes one bubble
 * at a time behind a "typing…" indicator. Then the replies the player can pick.
 */
const props = withDefaults(defineProps<{
  /** Every bubble of the chat, oldest first. */
  messages: readonly ChatMessage[]
  /** Bubbles before this index are already read and shown at once. */
  revealFrom: number
  /** i18n keys of the replies offered once every bubble is shown. */
  choices?: readonly string[]
  /** Accessible name of the history. */
  label: string
}>(), {
  choices: () => [],
})

const emit = defineEmits<{
  /** The player picked a reply, by index. */
  (e: 'choose', index: number): void
  /** Every bubble is shown and nothing is typing anymore. */
  (e: 'idle'): void
}>()

const { t } = useI18n()
const chatTime = useChatTime()
const reduced = useReducedMotion()

const visible = ref(Math.min(props.revealFrom, props.messages.length))
const typing = ref<ChatMessage | null>(null)
const scroller = ref<HTMLElement | null>(null)
let timer: ReturnType<typeof setTimeout> | undefined

function text(message: ChatMessage): string {
  return message.params
    ? t(message.text, { ...message.params })
    : t(message.text)
}

/** Time a contact takes to type a bubble, from its length. */
function typingDelay(message: ChatMessage): number {
  return 500 + Math.min(1600, text(message).length * 14)
}

async function scrollToEnd() {
  await nextTick()
  const el = scroller.value
  if (el) {
    el.scrollTo({
      top: el.scrollHeight,
      behavior: reduced.value ? 'auto' : 'smooth',
    })
  }
}

/** Show the next bubble, after a typing delay when someone writes it. */
function step() {
  clearTimeout(timer)
  if (visible.value >= props.messages.length) {
    typing.value = null
    emit('idle')
    return
  }
  const next = props.messages[visible.value]
  if (reduced.value || next.kind === 'player' || next.kind === 'system') {
    visible.value += 1
    scrollToEnd()
    step()
    return
  }
  // A contact reads the player's reply, or comes back later, before typing.
  const previous = props.messages[visible.value - 1]
  const pause = !previous
    ? 0
    : previous.kind === 'player'
      ? 900
      : previous.at !== next.at
        ? 1200
        : 0
  timer = setTimeout(() => {
    typing.value = next
    scrollToEnd()
    timer = setTimeout(() => {
      typing.value = null
      visible.value += 1
      scrollToEnd()
      timer = setTimeout(step, 250)
    }, typingDelay(next))
  }, pause)
}

function showAll() {
  clearTimeout(timer)
  visible.value = props.messages.length
  scrollToEnd()
  step()
}

watch(() => props.messages.length, (length, previous) => {
  if (length < previous)
    visible.value = Math.min(visible.value, length)
  if (!typing.value)
    step()
})

onMounted(() => {
  scrollToEnd()
  step()
})
onBeforeUnmount(() => clearTimeout(timer))

/** Shown bubbles, each with the day label when the day changes. */
const rows = computed(() => props.messages.slice(0, visible.value).map((message, index, list) => {
  const previous = list[index - 1]
  return {
    message,
    day: !previous || !sameDay(previous.at, message.at)
      ? chatTime.day(message.at)
      : null,
    /** First bubble of a run from the same speaker. */
    first: !previous || previous.kind !== message.kind || previous.speaker?.id !== message.speaker?.id,
  }
}))

const lastPlayerKey = computed(() => [...rows.value].reverse().find(r => r.message.kind === 'player')?.message.key)
const revealing = computed(() => visible.value < props.messages.length)
const showChoices = computed(() => !revealing.value && props.choices.length > 0)
</script>

<template>
  <div class="min-h-0 flex flex-1 flex-col">
    <div
      ref="scroller"
      class="tiny-scrollbar min-h-0 flex-1 overflow-y-auto bg-[#eef3fb] px-2 py-2 dark:bg-gray-900"
      role="log"
      aria-live="polite"
      :aria-label="props.label"
    >
      <template v-for="row in rows" :key="row.message.key">
        <p v-if="row.day" class="my-2 text-center text-[11px] text-gray-500 font-semibold dark:text-gray-400 first-letter:uppercase">
          {{ row.day }}
        </p>
        <p
          v-if="row.message.kind === 'system'"
          class="my-1 text-center text-xs text-amber-700 italic dark:text-amber-300"
        >
          <span class="i-game-icons:beer-stein mr-1 inline-block align-[-2px]" aria-hidden="true" />{{ text(row.message) }}
        </p>
        <div
          v-else-if="row.message.kind === 'player'"
          class="mb-1 flex flex-col items-end"
          :class="row.first ? 'mt-2' : ''"
        >
          <span class="sr-only">{{ t('components.pc.Chat.you') }}</span>
          <p class="max-w-[85%] rounded-2xl rounded-br-sm bg-blue-600 px-3 py-1.5 text-sm text-white shadow-sm">
            {{ text(row.message) }}
          </p>
          <span class="mt-0.5 text-[10px] text-gray-500 dark:text-gray-400">
            {{ chatTime.time(row.message.at) }}<template v-if="row.message.key === lastPlayerKey"> · {{ t('components.pc.Chat.seen') }}</template>
          </span>
        </div>
        <div
          v-else
          class="mb-1 flex items-end gap-1.5"
          :class="row.first ? 'mt-2' : ''"
        >
          <PcAvatar
            v-if="row.first && row.message.speaker"
            :character="row.message.speaker"
            class="h-7 w-7"
          />
          <span v-else class="w-7 shrink-0" />
          <div class="max-w-[85%] min-w-0 flex flex-col items-start">
            <span
              v-if="row.first && row.message.speaker"
              class="mb-0.5 ml-1 text-[11px] font-semibold"
              :class="row.message.kind === 'other' ? 'text-amber-700 dark:text-amber-300' : 'text-gray-600 dark:text-gray-300'"
            >
              {{ row.message.speaker.name }}
            </span>
            <p
              class="rounded-2xl rounded-bl-sm px-3 py-1.5 text-sm shadow-sm"
              :class="row.message.kind === 'other'
                ? 'bg-amber-100 text-amber-950 dark:bg-amber-900/60 dark:text-amber-50'
                : 'bg-white text-gray-900 dark:bg-gray-700 dark:text-gray-50'"
            >
              {{ text(row.message) }}
            </p>
            <span class="ml-1 mt-0.5 text-[10px] text-gray-500 dark:text-gray-400">{{ chatTime.time(row.message.at) }}</span>
          </div>
        </div>
      </template>
      <p
        v-if="typing?.speaker"
        class="mt-2 flex items-center gap-1.5 text-xs text-gray-500 italic dark:text-gray-400"
        aria-live="off"
      >
        <span class="pc-typing flex gap-0.5" aria-hidden="true"><span /><span /><span /></span>
        {{ t('components.pc.Chat.typing', { name: typing.speaker.name }) }}
      </p>
    </div>
    <div class="border-t border-gray-200 bg-white p-2 dark:border-gray-700 dark:bg-gray-800">
      <div v-if="revealing" class="flex justify-end">
        <UiButton variant="ghost" tone="neutral" size="sm" native-type="button" @click="showAll">
          {{ t('components.pc.Chat.showAll') }}
        </UiButton>
      </div>
      <div
        v-else-if="showChoices"
        class="flex flex-col gap-1.5"
        role="group"
        :aria-label="t('components.pc.Chat.replies')"
      >
        <button
          v-for="(choice, index) in props.choices"
          :key="choice"
          type="button"
          class="w-full border border-blue-300 rounded-xl bg-blue-50 px-3 py-2 text-left text-sm text-blue-900 transition-colors dark:border-blue-700 dark:bg-blue-950/60 hover:bg-blue-100 dark:text-blue-100 focus-visible:outline-2 focus-visible:outline-blue-500 focus-visible:outline-offset-2 dark:hover:bg-blue-900/60"
          @click="emit('choose', index)"
        >
          {{ t(choice) }}
        </button>
      </div>
      <slot v-else name="composer">
        <p class="text-center text-xs text-gray-500 dark:text-gray-400">
          {{ t('components.pc.Chat.nothingNew') }}
        </p>
      </slot>
    </div>
  </div>
</template>

<style scoped>
.pc-typing span {
  width: 5px;
  height: 5px;
  border-radius: 9999px;
  background: currentColor;
  animation: pc-typing 1s infinite ease-in-out;
}
.pc-typing span:nth-child(2) {
  animation-delay: 0.15s;
}
.pc-typing span:nth-child(3) {
  animation-delay: 0.3s;
}
@keyframes pc-typing {
  0%,
  80%,
  100% {
    opacity: 0.3;
    transform: translateY(0);
  }
  40% {
    opacity: 1;
    transform: translateY(-3px);
  }
}
</style>
