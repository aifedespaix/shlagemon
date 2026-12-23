<script setup lang="ts">
import type { PcMail } from '~/type/pc'
import { usePcShell } from '~/composables/usePcShell'
import { etronDecision } from '~/data/etronDecisions'

/**
 * Shlagmail: the mails received as the player progresses, sorted into the
 * inbox and the spam folder. Some carry Shlagidolars to collect.
 */
const audio = useAudioStore()
const { t } = useI18n()
const bar = useBarStore()
const chatTime = useChatTime()
const market = useEtronStore()
const shell = usePcShell()

type Folder = 'inbox' | 'spam'
const folder = ref<Folder>('inbox')
const openId = ref<string | null>(null)

const pcApps = usePcAppsStore()
const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root)
const narrow = computed(() => width.value > 0 && width.value < 560)

const list = computed(() => bar.inbox.filter(m => (folder.value === 'spam') === !!m.mail.spam))
/** Mails of the market that ask for an answer, newest first. */
const decisionRows = computed(() => folder.value === 'inbox' && pcApps.isOpen('etron')
  ? market.decisions
      .map(entry => ({
        entry,
        def: etronDecision(entry.id),
      }))
      .filter(row => row.def?.channel === 'mail')
      .reverse()
  : [])
const openDecision = computed(() => decisionRows.value.find(row => `decision:${row.entry.id}:${row.entry.at}` === openId.value))
const opened = computed(() => bar.inbox.find(m => m.mail.id === openId.value))
const hasOpen = computed(() => !!opened.value || !!openDecision.value)
const spamCount = computed(() => bar.inbox.filter(m => m.mail.spam && !bar.mailRead[m.mail.id]).length)

function senderName(mail: PcMail): string {
  return mail.fromName
    ? t(mail.fromName)
    : mail.from.name
}

function openMail(id: string) {
  openId.value = id
  bar.markMailRead(id)
}

function setFolder(value: Folder) {
  folder.value = value
  openId.value = null
}

/** Amount collected just now, for the confirmation. */
const collected = ref(0)
function claim(id: string) {
  collected.value = bar.claimAttachment(id)
  if (collected.value > 0)
    audio.playSynthSfx('shCoins', 'pcSystem')
}
watch(openId, () => {
  collected.value = 0
})
</script>

<template>
  <div ref="root" class="h-full min-h-0 flex flex-col bg-white dark:bg-gray-800">
    <div class="flex items-center gap-1 border-b border-gray-200 bg-gray-50 px-2 py-1 dark:border-gray-700 dark:bg-gray-900" role="tablist" :aria-label="t('components.pc.Mail.folders')">
      <button
        v-for="f in (['inbox', 'spam'] as const)"
        :key="f"
        type="button"
        role="tab"
        :aria-selected="folder === f"
        class="flex items-center gap-1 rounded-lg px-2.5 py-1 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-blue-500"
        :class="folder === f ? 'bg-white font-semibold shadow-sm dark:bg-gray-700' : 'text-gray-600 hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-800'"
        @click="setFolder(f)"
      >
        <span :class="f === 'inbox' ? 'i-carbon:email' : 'i-carbon:warning-alt'" aria-hidden="true" />
        {{ t(`components.pc.Mail.${f}`) }}
        <span v-if="f === 'inbox' && bar.unreadMails" class="rounded-full bg-blue-600 px-1.5 text-[11px] text-white font-bold">{{ bar.unreadMails }}</span>
        <span v-if="f === 'spam' && spamCount" class="rounded-full bg-gray-400 px-1.5 text-[11px] text-white font-bold">{{ spamCount }}</span>
      </button>
    </div>
    <div class="min-h-0 flex flex-1">
      <ul
        v-show="!narrow || !hasOpen"
        class="tiny-scrollbar min-h-0 overflow-y-auto border-r border-gray-200 dark:border-gray-700"
        :class="narrow ? 'w-full' : 'w-72 shrink-0'"
        role="list"
      >
        <li v-for="{ entry, def } in decisionRows" :key="`decision:${entry.id}:${entry.at}`">
          <button
            type="button"
            class="w-full flex items-start gap-2 border-b border-gray-100 px-2 py-2 text-left transition-colors dark:border-gray-700 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-blue-900/30 focus-visible:-outline-offset-2"
            :class="openId === `decision:${entry.id}:${entry.at}` ? 'bg-blue-100 dark:bg-blue-900/40' : ''"
            :aria-current="openId === `decision:${entry.id}:${entry.at}` ? 'true' : undefined"
            @click="openId = `decision:${entry.id}:${entry.at}`"
          >
            <PcAvatar :character="def!.from" class="h-9 w-9" />
            <span class="min-w-0 flex flex-1 flex-col">
              <span class="flex items-baseline gap-2">
                <span class="min-w-0 flex-1 truncate text-sm" :class="entry.choice === undefined ? 'font-bold' : ''">{{ def!.from.name }}</span>
                <span class="shrink-0 text-[10px] text-gray-500 dark:text-gray-400">{{ chatTime.short(entry.at) }}</span>
              </span>
              <span class="truncate text-xs" :class="entry.choice === undefined ? 'font-semibold' : 'text-gray-600 dark:text-gray-300'">
                <span v-if="entry.choice !== undefined" class="i-carbon:checkmark-filled mr-0.5 inline-block align-[-2px] text-emerald-600 dark:text-emerald-400" :aria-label="t('components.pc.Mail.answered')" role="img" />
                {{ t(def!.subject!) }}
              </span>
            </span>
          </button>
        </li>
        <li v-for="{ mail, at } in list" :key="mail.id">
          <button
            type="button"
            class="w-full flex items-start gap-2 border-b border-gray-100 px-2 py-2 text-left transition-colors dark:border-gray-700 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-blue-900/30 focus-visible:-outline-offset-2"
            :class="openId === mail.id ? 'bg-blue-100 dark:bg-blue-900/40' : ''"
            :aria-current="openId === mail.id ? 'true' : undefined"
            @click="openMail(mail.id)"
          >
            <PcAvatar :character="mail.from" class="h-9 w-9" />
            <span class="min-w-0 flex flex-1 flex-col">
              <span class="flex items-baseline gap-2">
                <span class="min-w-0 flex-1 truncate text-sm" :class="bar.mailRead[mail.id] ? '' : 'font-bold'">{{ senderName(mail) }}</span>
                <span class="shrink-0 text-[10px] text-gray-500 dark:text-gray-400">{{ chatTime.short(at) }}</span>
              </span>
              <span class="truncate text-xs" :class="bar.mailRead[mail.id] ? 'text-gray-600 dark:text-gray-300' : 'font-semibold'">
                <span v-if="mail.attachment && !bar.mailClaimed[mail.id]" class="i-carbon:attachment mr-0.5 inline-block align-[-2px]" :aria-label="t('components.pc.Mail.hasAttachment')" role="img" />
                {{ t(mail.subject) }}
              </span>
            </span>
          </button>
        </li>
        <li v-if="!list.length" class="p-4 text-center text-sm text-gray-500 dark:text-gray-400">
          {{ t('components.pc.Mail.empty') }}
        </li>
      </ul>
      <article
        v-if="openDecision"
        class="tiny-scrollbar min-h-0 min-w-0 flex flex-1 flex-col gap-3 overflow-y-auto p-3"
        :aria-label="t(openDecision.def!.subject!)"
      >
        <button
          v-if="narrow"
          type="button"
          class="flex items-center self-start gap-1 rounded px-1 text-sm text-blue-700 dark:text-blue-300 hover:underline focus-visible:outline-2 focus-visible:outline-blue-500"
          @click="openId = null"
        >
          <span class="i-carbon:arrow-left" aria-hidden="true" />
          {{ t('components.pc.Mail.back') }}
        </button>
        <h3 class="text-base font-bold leading-snug">
          {{ t(openDecision.def!.subject!) }}
        </h3>
        <div class="flex items-center gap-2">
          <PcAvatar :character="openDecision.def!.from" class="h-10 w-10" />
          <div class="min-w-0 flex flex-col text-sm">
            <span class="truncate font-semibold">{{ openDecision.def!.from.name }} <span class="text-xs text-gray-500 font-normal dark:text-gray-400">&lt;{{ openDecision.def!.address }}&gt;</span></span>
            <span class="text-xs text-gray-500 dark:text-gray-400 first-letter:uppercase">{{ chatTime.day(openDecision.entry.at) }}, {{ chatTime.time(openDecision.entry.at) }}</span>
          </div>
        </div>
        <PcEtronDecision :entry="openDecision.entry" />
      </article>
      <article
        v-else-if="opened"
        class="tiny-scrollbar min-h-0 min-w-0 flex flex-1 flex-col gap-3 overflow-y-auto p-3"
        :aria-label="t(opened.mail.subject)"
      >
        <button
          v-if="narrow"
          type="button"
          class="flex items-center self-start gap-1 rounded px-1 text-sm text-blue-700 dark:text-blue-300 hover:underline focus-visible:outline-2 focus-visible:outline-blue-500"
          @click="openId = null"
        >
          <span class="i-carbon:arrow-left" aria-hidden="true" />
          {{ t('components.pc.Mail.back') }}
        </button>
        <h3 class="text-base font-bold leading-snug">
          {{ t(opened.mail.subject) }}
        </h3>
        <div class="flex items-center gap-2">
          <PcAvatar :character="opened.mail.from" class="h-10 w-10" />
          <div class="min-w-0 flex flex-col text-sm">
            <span class="truncate font-semibold">{{ senderName(opened.mail) }} <span class="text-xs text-gray-500 font-normal dark:text-gray-400">&lt;{{ opened.mail.address }}&gt;</span></span>
            <span class="text-xs text-gray-500 dark:text-gray-400 first-letter:uppercase">{{ chatTime.day(opened.at) }}, {{ chatTime.time(opened.at) }}</span>
          </div>
        </div>
        <div class="flex flex-col gap-2 text-sm leading-relaxed">
          <p v-for="paragraph in opened.mail.body" :key="paragraph">
            {{ t(paragraph) }}
          </p>
        </div>
        <div v-if="opened.mail.bait" class="flex flex-col items-start gap-1">
          <button
            type="button"
            class="min-h-10 flex animate-pulse items-center gap-2 rounded-md bg-lime-400 px-3 text-sm text-black font-bold shadow motion-reduce:animate-none focus-visible:outline-2 focus-visible:outline-blue-500"
            @click="shell.infect(opened.mail.bait)"
          >
            <span class="i-carbon:download" aria-hidden="true" />
            {{ t('components.pc.Mail.bait') }}
          </button>
          <span class="text-[10px] text-gray-500 dark:text-gray-400">{{ t('components.pc.Mail.baitHint') }}</span>
        </div>
        <div
          v-if="opened.mail.attachment"
          class="flex flex-wrap items-center gap-2 border border-gray-300 rounded-xl bg-gray-50 p-2 dark:border-gray-600 dark:bg-gray-900"
        >
          <span class="i-carbon:document-pdf h-8 w-8 text-red-600" aria-hidden="true" />
          <span class="min-w-0 flex flex-1 flex-col">
            <span class="truncate text-sm font-semibold">{{ t(opened.mail.attachment.label) }}</span>
            <UiCurrencyAmount :amount="bar.attachmentAmount(opened.mail)" currency="shlagidolar" class="text-xs" />
          </span>
          <UiButton
            v-if="!bar.mailClaimed[opened.mail.id]"
            native-type="button"
            size="sm"
            @click="claim(opened.mail.id)"
          >
            <span class="i-carbon:download" aria-hidden="true" />
            {{ t('components.pc.Mail.claim') }}
          </UiButton>
          <span v-else class="text-xs text-green-700 font-semibold dark:text-green-400" role="status">
            {{ collected ? t('components.pc.Mail.collected', { n: collected }) : t('components.pc.Mail.alreadyCollected') }}
          </span>
        </div>
      </article>
      <div
        v-else-if="!narrow"
        class="flex flex-1 flex-col items-center justify-center gap-2 p-4 text-center text-sm text-gray-500 dark:text-gray-400"
      >
        <span class="i-carbon:email h-10 w-10 opacity-50" aria-hidden="true" />
        {{ t('components.pc.Mail.pick') }}
      </div>
    </div>
  </div>
</template>
