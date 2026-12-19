<script setup lang="ts">
import type { NotificationEntry } from '~/type/notification'
import { CATEGORY_META, orderToasts } from '~/utils/notifications'

/**
 * Pop-ups of the notifications, bottom right (above the bottom bar on mobile).
 *
 * Only the most important (then the most recent) is shown in full, the others
 * wait behind it as a stack with a « +N » chip. A pop-up ends by flying into
 * the bell, where the line already sits in the journal.
 */
const store = useNotificationsStore()
const ui = useUIStore()
const reduced = useReducedMotion()
const { t } = useI18n()

interface View {
  id: number
  entry: NotificationEntry
  shownAt: number
  duration: number
  level: NotificationEntry['level']
  at: number
}

const views = computed<View[]>(() => orderToasts(store.toasts.flatMap((state) => {
  const entry = store.entries.find(e => e.id === state.id)
  return entry
    ? [
        {
          ...state,
          entry,
          level: entry.level,
          at: entry.at,
        },
      ]
    : []
})))

const expanded = ref(false)
const hovering = ref(false)
const now = ref(Date.now())
const leaving = reactive(new Set<number>())
const elements = new Map<number, HTMLElement>()
const TICK = 100

function setElement(id: number, el: unknown) {
  if (el instanceof HTMLElement)
    elements.set(id, el)
  else
    elements.delete(id)
}

function findBell(): HTMLElement | null {
  if (typeof document === 'undefined')
    return null
  const bells = [
    ...document.querySelectorAll<HTMLElement>('[data-notification-bell]'),
  ]
  return bells.find(el => el.getClientRects().length > 0) ?? null
}

function finish(id: number, landed: boolean) {
  leaving.delete(id)
  store.dismissToast(id)
  if (landed)
    store.bellTick++
}

/** Ends a pop-up: it shrinks and flies to the bell, or just fades with reduced motion. */
function dismiss(id: number) {
  if (leaving.has(id))
    return
  leaving.add(id)
  const el = elements.get(id)
  const bell = findBell()
  if (!el || !el.animate || reduced.value) {
    finish(id, false)
    return
  }
  if (!bell) {
    const fade = el.animate([
      { opacity: 1 },
      { opacity: 0 },
    ], { duration: 180, fill: 'forwards' })
    fade.onfinish = () => finish(id, false)
    return
  }
  const from = el.getBoundingClientRect()
  const to = bell.getBoundingClientRect()
  const dx = to.left + to.width / 2 - (from.left + from.width / 2)
  const dy = to.top + to.height / 2 - (from.top + from.height / 2)
  el.style.zIndex = '60'
  const flight = el.animate([
    { transform: 'none', opacity: 1 },
    { transform: `translate(${dx * 0.25}px, ${dy * 0.25}px) scale(0.55)`, opacity: 0.95, offset: 0.35 },
    { transform: `translate(${dx}px, ${dy}px) scale(0.04)`, opacity: 0.2 },
  ], { duration: 650, easing: 'cubic-bezier(0.5, 0, 0.75, 0.4)', fill: 'forwards' })
  flight.onfinish = () => finish(id, true)
}

const paused = computed(() => hovering.value || expanded.value)

// One slow timer while pop-ups are on screen: expiry, pause on hover, progress bars.
const timer = useIntervalFn(() => {
  now.value = Date.now()
  if (paused.value) {
    store.toasts = store.toasts.map(s => ({ ...s, shownAt: s.shownAt + TICK }))
    return
  }
  for (const view of views.value) {
    if (now.value - view.shownAt >= view.duration)
      dismiss(view.id)
  }
}, TICK, { immediate: false })

watch(() => store.toasts.length, (length) => {
  if (length) {
    now.value = Date.now()
    timer.resume()
  }
  else {
    timer.pause()
    expanded.value = false
    hovering.value = false
  }
}, { immediate: true })

const main = computed(() => views.value[0] ?? null)
const behind = computed(() => views.value.slice(1))
/** Cards peeking out from behind the first one (two at most). */
const ghosts = computed(() => behind.value.slice(0, 2))
const shown = computed(() => expanded.value
  ? views.value
  : main.value
    ? [main.value]
    : [])

function progress(view: View): number {
  return Math.max(0, Math.min(1, 1 - (now.value - view.shownAt) / view.duration))
}

function run(view: View) {
  store.runAction(view.entry)
}

// Swipe to the right to dismiss, like a notification on a phone.
const drag = reactive<{ id: number | null, x: number, startX: number }>({ id: null, x: 0, startX: 0 })
function onPointerDown(view: View, event: PointerEvent) {
  if (event.pointerType === 'mouse' || (event.target as HTMLElement).closest('button'))
    return
  drag.id = view.id
  drag.startX = event.clientX
  drag.x = 0
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function onPointerMove(event: PointerEvent) {
  if (drag.id === null)
    return
  drag.x = Math.max(0, event.clientX - drag.startX)
}
function onPointerUp() {
  if (drag.id === null)
    return
  const id = drag.id
  const far = drag.x > 70
  drag.id = null
  drag.x = 0
  if (far)
    finish(id, false)
}
function cardStyle(view: View) {
  return drag.id === view.id
    ? { transform: `translateX(${drag.x}px)`, opacity: 1 - drag.x / 260, transition: 'none' }
    : undefined
}
</script>

<template>
  <div
    v-if="views.length"
    class="n-toasts pointer-events-none fixed z-40 flex flex-col items-end"
    :class="ui.isMobile ? 'is-mobile' : ''"
    role="region"
    :aria-label="t('components.notification.Toasts.label')"
    @pointerenter="hovering = true"
    @pointerleave="hovering = false"
  >
    <div class="w-full flex flex-col-reverse gap-2" aria-live="polite">
      <div
        v-for="(view, index) in shown"
        :key="view.id"
        class="relative isolate w-full"
        :style="{ marginBottom: index === 0 && !expanded ? `${ghosts.length * 5}px` : undefined }"
      >
        <!-- The others wait behind the first one, like a stack of cards. -->
        <template v-if="index === 0 && !expanded">
          <div
            v-for="(ghost, g) in ghosts"
            :key="ghost.id"
            class="n-ghost absolute inset-y-0 border rounded-xl bg-white dark:bg-gray-900"
            :style="{ '--c': CATEGORY_META[ghost.entry.category].color, 'left': `${(g + 1) * 8}px`, 'right': `${(g + 1) * 8}px`, 'transform': `translateY(${(g + 1) * 5}px)`, 'zIndex': -1 - g }"
            aria-hidden="true"
          />
        </template>
        <article
          :ref="el => setElement(view.id, el)"
          class="n-toast pointer-events-auto relative w-full flex cursor-pointer select-none gap-2.5 overflow-hidden border rounded-xl bg-white p-2.5 text-gray-900 shadow-lg dark:bg-gray-900 dark:text-gray-100"
          :class="{ 'is-important': view.level === 2 }"
          :style="{ '--c': CATEGORY_META[view.entry.category].color, ...cardStyle(view) }"
          role="status"
          @click="dismiss(view.id)"
          @pointerdown="onPointerDown(view, $event)"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
        >
          <NotificationTile :entry="view.entry" />
          <div class="min-w-0 flex-1">
            <div class="flex items-baseline gap-1.5">
              <span class="n-toast-cat truncate text-[11px] font-bold">{{ t(`components.notification.Panel.categories.${view.entry.category}`) }}</span>
              <span v-if="view.entry.count > 1" class="rounded-full bg-gray-100 px-1.5 text-[11px] text-gray-600 tabular-nums dark:bg-gray-800 dark:text-gray-300">×<UiNum :value="view.entry.count" /></span>
            </div>
            <p class="line-clamp-3 break-words text-sm leading-snug" :class="{ 'font-semibold': view.level === 2 }">
              {{ view.entry.text }}
            </p>
            <button
              v-if="view.entry.action"
              type="button"
              class="n-toast-action mt-1.5 min-h-8 inline-flex items-center gap-1 border rounded-md px-2.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              @click.stop="run(view)"
            >
              <span :class="view.entry.action.kind === 'travel' ? 'i-carbon-arrow-right' : 'i-carbon-launch'" aria-hidden="true" />
              {{ view.entry.action.label }}
            </button>
          </div>
          <button
            type="button"
            class="n-toast-close absolute right-1 top-1 h-6 w-6 flex items-center justify-center rounded-md text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
            :aria-label="t('components.notification.Toasts.dismiss')"
            @click.stop="dismiss(view.id)"
          >
            <span class="i-carbon-close text-sm" aria-hidden="true" />
          </button>
          <span class="n-toast-bar absolute bottom-0 left-0 h-0.5 w-full" :style="{ transform: `scaleX(${progress(view)})` }" aria-hidden="true" />
        </article>
      </div>
    </div>

    <button
      v-if="behind.length || expanded"
      type="button"
      class="pointer-events-auto mt-1.5 inline-flex items-center gap-1 border border-gray-200 rounded-full bg-white px-2.5 py-0.5 text-xs text-gray-600 shadow dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      <span :class="expanded ? 'i-carbon-chevron-down' : 'i-carbon-chevron-up'" aria-hidden="true" />
      {{ expanded ? t('components.notification.Toasts.fold') : t('components.notification.Toasts.more', { count: behind.length }) }}
    </button>
  </div>
</template>

<style scoped>
.n-toasts {
  right: 0.75rem;
  /* Desktop: just above the folded journal title bar (2.5 rem), where the pop-ups fly to. */
  bottom: 3.75rem;
  width: min(22rem, calc(100vw - 1.5rem));
}

/* Above the bottom bar (3.5 / 4 rem) and the safe area. */
.n-toasts.is-mobile {
  bottom: calc(4.5rem + env(safe-area-inset-bottom, 0px));
}

.n-toast {
  border-color: color-mix(in srgb, var(--c) 28%, transparent);
  animation: n-toast-in 0.32s cubic-bezier(0.2, 1.3, 0.4, 1);
}

.n-toast.is-important {
  background: color-mix(in srgb, var(--c) 9%, white);
  border-color: color-mix(in srgb, var(--c) 55%, transparent);
}

.dark .n-toast.is-important {
  background: color-mix(in srgb, var(--c) 16%, rgb(17 24 39));
}

.n-toast-cat {
  color: var(--c);
}

.dark .n-toast-cat,
.dark .n-toast-action {
  color: color-mix(in srgb, var(--c) 65%, white);
}

.n-toast-bar {
  background: var(--c);
  transform-origin: left;
  transition: transform 0.12s linear;
}

.n-toast-action {
  color: var(--c);
  border-color: color-mix(in srgb, var(--c) 55%, transparent);
}

.n-toast-action:hover {
  color: #fff;
  background: var(--c);
}

.n-ghost {
  border-color: color-mix(in srgb, var(--c) 45%, transparent);
  box-shadow: 0 2px 6px rgb(15 23 42 / 0.12);
}

@keyframes n-toast-in {
  from {
    opacity: 0;
    transform: translateY(14px) scale(0.94);
  }
}

html.reduce-motion .n-toast {
  animation: none;
}
</style>
