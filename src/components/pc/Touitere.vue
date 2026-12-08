<script setup lang="ts">
import type { PcArticleId } from '~/type/pc'
import { TOUITERE_PARAMS } from '~/data/pc/touitere'

/**
 * Touitère, the bird network Étron Muscle keeps threatening to buy: the kings post after each defeat, the
 * regulars post as the player progresses, and the trends hint at what the
 * player needs, each opening its Shlagipédia article.
 */
const emit = defineEmits<{
  /** Open a Shlagipédia article. */
  openArticle: [id: PcArticleId]
}>()

const { t, locale } = useI18n()
const bar = useBarStore()
const chatTime = useChatTime()

/** Posts newer than this were not seen before this visit. */
const seenBefore = bar.touitereSeenAt
onMounted(() => bar.markTouitereSeen())

const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root)
const narrow = computed(() => width.value > 0 && width.value < 620)

function compact(n: number): string {
  return new Intl.NumberFormat(locale.value, { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}
</script>

<template>
  <div ref="root" class="h-full min-h-0 flex bg-sky-50 text-slate-800 dark:bg-slate-900 dark:text-slate-100" :class="narrow ? 'flex-col' : ''">
    <aside
      class="shrink-0 border-sky-200 bg-white dark:border-slate-700 dark:bg-slate-800"
      :class="narrow ? 'border-b px-2 py-2' : 'order-2 w-60 border-l p-3'"
      :aria-label="t('components.pc.Touitere.trends')"
    >
      <h3 class="mb-1 text-sm font-extrabold" :class="narrow ? 'sr-only' : ''">
        {{ t('components.pc.Touitere.trends') }}
      </h3>
      <ul class="flex gap-1" :class="narrow ? 'tiny-scrollbar overflow-x-auto' : 'flex-col'">
        <li v-for="trend in bar.trends" :key="trend.id" class="shrink-0">
          <button
            type="button"
            class="w-full flex flex-col rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-sky-500 dark:hover:bg-white/10"
            :class="narrow ? 'max-w-56 bg-sky-50 dark:bg-white/5' : ''"
            @click="emit('openArticle', trend.article)"
          >
            <span class="text-sm text-sky-600 font-bold dark:text-sky-400">#{{ trend.tag }}</span>
            <span class="text-xs text-slate-500 leading-snug dark:text-slate-400" :class="narrow ? 'line-clamp-2' : ''">{{ t(trend.hint, TOUITERE_PARAMS) }}</span>
          </button>
        </li>
      </ul>
    </aside>

    <section class="tiny-scrollbar min-h-0 min-w-0 flex-1 overflow-y-auto" :aria-label="t('components.pc.Touitere.feed')">
      <header class="sticky top-0 z-1 flex items-center gap-2 border-b border-sky-200 bg-white/90 px-3 py-1.5 backdrop-blur dark:border-slate-700 dark:bg-slate-900/90">
        <img src="/pc/touitere.svg" alt="" class="h-6 w-6">
        <h3 class="text-sm font-extrabold">
          {{ t('components.pc.Touitere.feed') }}
        </h3>
      </header>
      <p v-if="!bar.feed.length" class="p-4 text-center text-sm text-slate-500 dark:text-slate-400">
        {{ t('components.pc.Touitere.empty') }}
      </p>
      <article
        v-for="{ post, at } in bar.feed"
        :key="post.id"
        class="flex gap-2 border-b border-sky-100 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900"
        :class="at > seenBefore ? '!bg-sky-100 dark:!bg-sky-950/50' : ''"
      >
        <PcAvatar :character="post.author" class="h-10 w-10 shrink-0" />
        <div class="min-w-0 flex flex-1 flex-col gap-1">
          <p class="flex flex-wrap items-center gap-x-1 text-sm leading-tight">
            <span class="font-bold">{{ post.author.name }}</span>
            <span class="i-mdi:check-decagram h-4 w-4 text-sky-500" role="img" :aria-label="t('components.pc.Touitere.verified')" />
            <span class="text-slate-500 dark:text-slate-400">@{{ post.handle }} · {{ chatTime.short(at) }}</span>
            <span v-if="at > seenBefore" class="rounded bg-sky-500 px-1 text-[10px] text-white font-bold uppercase">{{ t('components.pc.Touitere.new') }}</span>
          </p>
          <p class="text-sm leading-snug">
            {{ t(post.text) }}
          </p>
          <div class="flex items-center gap-5 text-xs text-slate-500 dark:text-slate-400">
            <span class="flex items-center gap-1" :aria-label="t('components.pc.Touitere.reposts', { n: compact(post.reposts) })">
              <span class="i-mdi:repeat-variant h-4 w-4" aria-hidden="true" />{{ compact(post.reposts) }}
            </span>
            <button
              type="button"
              class="flex items-center gap-1 rounded px-1 transition-colors hover:text-pink-500 focus-visible:outline-2 focus-visible:outline-pink-500"
              :class="bar.postLiked[post.id] ? 'text-pink-500' : ''"
              :aria-pressed="!!bar.postLiked[post.id]"
              :aria-label="t('components.pc.Touitere.like', { n: compact(post.likes + (bar.postLiked[post.id] ? 1 : 0)) })"
              @click="bar.toggleLike(post.id)"
            >
              <span class="h-4 w-4" :class="bar.postLiked[post.id] ? 'i-mdi:heart' : 'i-mdi:heart-outline'" aria-hidden="true" />
              {{ compact(post.likes + (bar.postLiked[post.id] ? 1 : 0)) }}
            </button>
          </div>
        </div>
      </article>
    </section>
  </div>
</template>
