<script setup lang="ts">
import type { PcArticleId } from '~/type/pc'
import { pcArticle, pcArticles } from '~/data/pc/wiki'

/**
 * Shlagipédia, in a fake browser: the hidden rules of the game, each article
 * disputed by the character it upsets. Back and forward follow the pages
 * visited.
 */
const props = defineProps<{
  /** Article to show, as asked by another app (a trend of X). */
  article?: PcArticleId | null
}>()

const { t, locale } = useI18n()

/** Pages visited, `null` for the home page. */
const history = ref<(PcArticleId | null)[]>([props.article ?? null])
const index = ref(0)
const current = computed(() => history.value[index.value])
const page = computed(() => current.value
  ? pcArticle(current.value)
  : null)

function go(id: PcArticleId | null) {
  if (id === current.value)
    return
  history.value = [
    ...history.value.slice(0, index.value + 1),
    id,
  ]
  index.value = history.value.length - 1
}

watch(() => props.article, (id) => {
  if (id)
    go(id)
})

const content = ref<HTMLElement | null>(null)
watch(current, () => content.value?.scrollTo({ top: 0 }))

const address = computed(() => `shlagipedia.shl/wiki/${page.value
  ? t(page.value.title).replaceAll(' ', '_')
  : t('components.pc.Wiki.homeSlug')}`)

/** Params of the open article, big numbers formatted for the locale. */
const params = computed(() => Object.fromEntries(Object.entries(page.value?.params ?? {}).map(([key, value]) => [
  key,
  typeof value === 'number' && value >= 10_000
    ? new Intl.NumberFormat(locale.value).format(value)
    : value,
])))

const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root)
const narrow = computed(() => width.value > 0 && width.value < 600)
</script>

<template>
  <div ref="root" class="h-full min-h-0 flex flex-col bg-white text-gray-900 dark:bg-gray-900 dark:text-gray-100">
    <div class="flex items-center gap-1 border-b border-gray-200 bg-gray-100 px-2 py-1.5 dark:border-gray-700 dark:bg-gray-800">
      <button
        type="button"
        class="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-gray-700"
        :disabled="index === 0"
        :aria-label="t('components.pc.Wiki.back')"
        @click="index -= 1"
      >
        <span class="i-carbon:arrow-left h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-gray-700"
        :disabled="index >= history.length - 1"
        :aria-label="t('components.pc.Wiki.forward')"
        @click="index += 1"
      >
        <span class="i-carbon:arrow-right h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-gray-700"
        :aria-label="t('components.pc.Wiki.home')"
        @click="go(null)"
      >
        <span class="i-carbon:home h-4 w-4" aria-hidden="true" />
      </button>
      <span class="min-w-0 flex flex-1 items-center gap-1.5 truncate rounded-full bg-white px-3 py-1 text-xs text-gray-600 dark:bg-gray-900 dark:text-gray-300">
        <span class="i-carbon:locked h-3 w-3 shrink-0 text-green-600" aria-hidden="true" />
        <span class="truncate">{{ address }}</span>
      </span>
    </div>

    <div class="min-h-0 flex flex-1">
      <nav
        v-if="!narrow"
        class="tiny-scrollbar w-44 shrink-0 overflow-y-auto border-r border-gray-200 p-2 text-sm dark:border-gray-700"
        :aria-label="t('components.pc.Wiki.articles')"
      >
        <button
          type="button"
          class="mb-2 w-full flex items-center gap-1.5 rounded px-1 py-1 text-left text-base font-bold font-serif hover:bg-gray-100 dark:hover:bg-gray-800"
          @click="go(null)"
        >
          <span class="i-mdi:emoticon-poop h-5 w-5 text-amber-800 dark:text-amber-400" aria-hidden="true" />
          {{ t('components.pc.Wiki.name') }}
        </button>
        <ul class="flex flex-col">
          <li v-for="a in pcArticles" :key="a.id">
            <button
              type="button"
              class="w-full rounded px-1.5 py-1 text-left text-blue-700 hover:bg-blue-50 dark:text-sky-400 hover:underline focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-gray-800"
              :class="current === a.id ? 'bg-blue-50 font-semibold dark:bg-gray-800' : ''"
              :aria-current="current === a.id ? 'page' : undefined"
              @click="go(a.id)"
            >
              {{ t(a.title) }}
            </button>
          </li>
        </ul>
      </nav>

      <div ref="content" class="tiny-scrollbar min-w-0 flex-1 overflow-y-auto px-4 py-3">
        <article v-if="page" class="max-w-2xl flex flex-col gap-3">
          <h2 class="border-b border-gray-300 pb-1 text-2xl font-serif dark:border-gray-600">
            {{ t(page.title) }}
          </h2>
          <p class="text-xs text-gray-500 italic">
            {{ t('components.pc.Wiki.from') }}
          </p>
          <div class="flex items-center gap-2 border border-l-4 border-amber-300 border-l-amber-500 rounded bg-amber-50 p-2 text-sm dark:border-amber-800 dark:bg-amber-950/40" role="note">
            <PcAvatar :character="page.disputedBy" class="h-8 w-8 shrink-0" />
            <span>{{ t(page.banner) }}</span>
          </div>
          <p v-for="p in page.paragraphs" :key="p" class="text-sm leading-relaxed">
            {{ t(p, params) }}
          </p>
        </article>
        <div v-else class="max-w-2xl flex flex-col gap-3">
          <h2 class="flex items-center gap-2 text-2xl font-serif">
            <span class="i-mdi:emoticon-poop h-7 w-7 text-amber-800 dark:text-amber-400" aria-hidden="true" />
            {{ t('components.pc.Wiki.name') }}
          </h2>
          <p class="text-sm text-gray-600 dark:text-gray-300">
            {{ t('components.pc.Wiki.tagline') }}
          </p>
          <ul class="grid gap-2" :class="narrow ? 'grid-cols-1' : 'grid-cols-2'">
            <li v-for="a in pcArticles" :key="a.id">
              <button
                type="button"
                class="w-full flex items-center gap-2 border border-gray-200 rounded-lg p-2 text-left dark:border-gray-700 hover:border-blue-400 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-gray-800"
                @click="go(a.id)"
              >
                <PcAvatar :character="a.disputedBy" class="h-8 w-8 shrink-0" />
                <span class="text-sm text-blue-700 font-semibold dark:text-sky-400">{{ t(a.title) }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>
