<script setup lang="ts">
import type { PcArticleId } from '~/type/pc'
import { X_PARAMS } from '~/data/pc/x'

/**
 * X, the network Étron Muscle bought: the kings post after each defeat, the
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
const seenBefore = bar.xSeenAt
onMounted(() => bar.markXSeen())

const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root)
const narrow = computed(() => width.value > 0 && width.value < 620)

function compact(n: number): string {
  return new Intl.NumberFormat(locale.value, { notation: 'compact', maximumFractionDigits: 1 }).format(n)
}
</script>

<template>
  <div ref="root" class="h-full min-h-0 flex bg-black text-gray-100" :class="narrow ? 'flex-col' : ''">
    <aside
      class="shrink-0 border-gray-800"
      :class="narrow ? 'border-b px-2 py-2' : 'order-2 w-60 border-l p-3'"
      :aria-label="t('components.pc.X.trends')"
    >
      <h3 class="mb-1 text-sm font-extrabold" :class="narrow ? 'sr-only' : ''">
        {{ t('components.pc.X.trends') }}
      </h3>
      <ul class="flex gap-1" :class="narrow ? 'tiny-scrollbar overflow-x-auto' : 'flex-col'">
        <li v-for="trend in bar.trends" :key="trend.id" class="shrink-0">
          <button
            type="button"
            class="w-full flex flex-col rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-sky-400"
            :class="narrow ? 'max-w-56 bg-white/5' : ''"
            @click="emit('openArticle', trend.article)"
          >
            <span class="text-sm text-sky-400 font-bold">#{{ trend.tag }}</span>
            <span class="text-xs text-gray-400 leading-snug" :class="narrow ? 'line-clamp-2' : ''">{{ t(trend.hint, X_PARAMS) }}</span>
          </button>
        </li>
      </ul>
    </aside>

    <section class="tiny-scrollbar min-h-0 min-w-0 flex-1 overflow-y-auto" :aria-label="t('components.pc.X.feed')">
      <p v-if="!bar.feed.length" class="p-4 text-center text-sm text-gray-400">
        {{ t('components.pc.X.empty') }}
      </p>
      <article
        v-for="{ post, at } in bar.feed"
        :key="post.id"
        class="flex gap-2 border-b border-gray-800 px-3 py-2.5"
        :class="at > seenBefore ? 'bg-sky-950/40' : ''"
      >
        <PcAvatar :character="post.author" class="h-10 w-10 shrink-0" />
        <div class="min-w-0 flex flex-1 flex-col gap-1">
          <p class="flex flex-wrap items-center gap-x-1 text-sm leading-tight">
            <span class="font-bold">{{ post.author.name }}</span>
            <span class="i-mdi:check-decagram h-4 w-4 text-sky-400" role="img" :aria-label="t('components.pc.X.verified')" />
            <span class="text-gray-500">@{{ post.handle }} · {{ chatTime.short(at) }}</span>
            <span v-if="at > seenBefore" class="rounded bg-sky-500 px-1 text-[10px] text-white font-bold uppercase">{{ t('components.pc.X.new') }}</span>
          </p>
          <p class="text-sm leading-snug">
            {{ t(post.text) }}
          </p>
          <div class="flex items-center gap-5 text-xs text-gray-500">
            <span class="flex items-center gap-1" :aria-label="t('components.pc.X.reposts', { n: compact(post.reposts) })">
              <span class="i-mdi:repeat-variant h-4 w-4" aria-hidden="true" />{{ compact(post.reposts) }}
            </span>
            <button
              type="button"
              class="flex items-center gap-1 rounded px-1 transition-colors hover:text-pink-500 focus-visible:outline-2 focus-visible:outline-pink-500"
              :class="bar.postLiked[post.id] ? 'text-pink-500' : ''"
              :aria-pressed="!!bar.postLiked[post.id]"
              :aria-label="t('components.pc.X.like', { n: compact(post.likes + (bar.postLiked[post.id] ? 1 : 0)) })"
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
