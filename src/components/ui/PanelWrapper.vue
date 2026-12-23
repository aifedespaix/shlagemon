<script setup lang="ts">
import type { BadgeColor } from '~/type/badge'
import { storeToRefs } from 'pinia'

const props = withDefaults(defineProps<{
  title?: string
  isInline?: boolean
  isScrollable?: boolean
  isMobileHidable?: boolean
  isLocked?: boolean
  badge?: number
  badgeColor?: BadgeColor
  badgeClick?: () => void
  /** Whether clicking the title folds the content. Defaults to `true`. */
  collapsible?: boolean
  /** Shows a pointer on the title bar, for parents that react to `title-click`. */
  titleClickable?: boolean
  /** Shows a grab handle on the title bar and spreads these listeners on it. */
  handle?: {
    listeners: Record<string, unknown>
    armed: boolean
    dragging: boolean
    /** Action the drag direction would trigger, shown as a hint in the title bar. */
    action?: 'expand' | 'collapse' | 'close'
    label?: string
  }
}>(), {
  collapsible: true,
})
const emit = defineEmits<{ (e: 'titleClick'): void }>()
/*
 * Slots:
 * - default: panel content;
 * - icon: icon shown before the title;
 * - actions: buttons shown at the right of the title bar;
 * - title-extra: discreet note shown after the title;
 * - overlay: laid over the whole panel (icon tab of a put away column).
 */
const opened = ref(true)
const { isMobile } = storeToRefs(useUIStore())

const hidable = computed(() => props.collapsible && (!isMobile.value || props.isMobileHidable))

function toggle() {
  if (!hidable.value)
    return
  if (props.title)
    opened.value = !opened.value
}

function beforeEnter(el: Element) {
  const element = el as HTMLElement
  element.style.height = '0'
}

function enter(el: Element) {
  const element = el as HTMLElement
  element.style.height = `${element.scrollHeight}px`
}

function afterEnter(el: Element) {
  const element = el as HTMLElement
  element.style.height = 'auto'
}

function beforeLeave(el: Element) {
  const element = el as HTMLElement
  element.style.height = `${element.scrollHeight}px`
}

function leave(el: Element) {
  const element = el as HTMLElement
  void element.offsetHeight
  element.style.height = '0'
}

function afterLeave(el: Element) {
  const element = el as HTMLElement
  element.style.height = 'auto'
}

const wrapperClasses = computed(() => {
  const unocss: string[] = []
  if (!props.isInline && opened.value)
    unocss.push('flex-1')
  return unocss.join(' ')
})

const contentClasses = computed(() => {
  const unocss: string[] = []
  if (props.isInline)
    unocss.push('flex', 'items-center', 'justify-center')
  if (props.isScrollable) {
    unocss.push('overflow-auto tiny-scrollbar')
  }
  else if (!props.isInline) {
    unocss.push('overflow-hidden')
  }

  return unocss.join(' ')
})

const titleClasses = computed(() => {
  const classes = []
  if (hidable.value || props.titleClickable)
    classes.push('cursor-pointer')

  return classes.join(' ')
})

const showBadge = computed(() => (props.badge ?? 0) > 0)

function onTitleClick() {
  emit('titleClick')
  toggle()
}

/**
 * Marks all panel content as seen when right-clicking the title.
 * Uses context menu event to avoid toggling panel state.
 */
function onTitleContextMenu() {
  if (showBadge.value)
    props.badgeClick?.()
}

function clickPrevented(e: MouseEvent) {
  if (props.isLocked) {
    e.preventDefault()
    e.stopPropagation()
    return false
  }
}
</script>

<template>
  <div class="panel-wrapper" v-bind="$attrs" :class="wrapperClasses">
    <div
      v-if="props.title"
      class="panel-head relative h-8 min-h-8 flex shrink-0 items-center justify-between gap-1 px-2"
      :class="[titleClasses, props.handle ? 'touch-none' : '']"
      v-bind="props.handle?.listeners"
      @click="onTitleClick"
      @contextmenu.prevent="onTitleContextMenu"
    >
      <div
        v-if="props.handle"
        class="panel-grip pointer-events-none absolute left-1/2 top-px h-0.5 w-10 rounded-full transition-all duration-150 -translate-x-1/2"
        :class="props.handle.armed ? (props.handle.action === 'close' ? 'bg-rose-400 w-14' : 'bg-brand-400 w-14') : props.handle.dragging ? 'bg-gray-500 dark:bg-gray-300' : 'bg-gray-300 dark:bg-gray-600'"
        aria-hidden="true"
      />
      <Transition name="swipe-hint">
        <div
          v-if="props.handle?.action"
          class="swipe-hint pointer-events-none absolute inset-0 z-1 flex items-center justify-center gap-1 text-sm font-bold"
          :class="[
            props.handle.action === 'close' ? 'text-rose-500 dark:text-rose-300' : 'text-brand-ink',
            props.handle.armed ? 'swipe-hint-armed' : 'opacity-60',
          ]"
          aria-hidden="true"
        >
          <div
            :class="props.handle.action === 'close' ? 'i-carbon-close' : props.handle.action === 'expand' ? 'i-carbon-chevron-up' : 'i-carbon-chevron-down'"
          />
          {{ props.handle.label }}
        </div>
      </Transition>
      <div class="min-w-0 flex items-center gap-1">
        <span class="panel-icon flex shrink-0 items-center"><slot name="icon" /></span>
        <span class="panel-title grid min-w-0"><span class="min-w-0 truncate text-sm font-bold leading-none">{{ props.title }}</span></span>
        <slot name="title-extra" />
        <UiBadge
          v-if="showBadge"
          :color="props.badgeColor || 'primary'"
          size="xs"
          inline
          class="panel-badge"
          :clearable="!!props.badgeClick"
          @clear="props.badgeClick?.()"
        >
          {{ props.badge }}
        </UiBadge>
      </div>
      <div class="relative flex shrink-0 items-center">
        <slot name="actions" />
        <div v-if="hidable" class="i-carbon-chevron-down transition-transform" :class="opened ? '' : 'rotate-90'" />
      </div>
    </div>
    <Transition
      name="collapse"
      @before-enter="beforeEnter"
      @enter="enter"
      @after-enter="afterEnter"
      @before-leave="beforeLeave"
      @leave="leave"
      @after-leave="afterLeave"
    >
      <div v-show="opened" class="panel-body flex flex-1 flex-col items-center" :class="contentClasses">
        <slot />
      </div>
    </Transition>
    <slot name="overlay" />
    <div v-if="props.isLocked" class="absolute inset-0 z-99999999 bg-black/20 dark:bg-black/40" @click="clickPrevented" />
  </div>
</template>

<style scoped>
.panel-wrapper {
  @apply relative flex flex-col rounded bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800;
}

.panel-title {
  grid-template-columns: minmax(0, 1fr);
}

.swipe-hint {
  backdrop-filter: blur(2px);
  background-color: rgb(255 255 255 / 0.85);
}

:global(.dark .swipe-hint) {
  background-color: rgb(17 24 39 / 0.85);
}

.swipe-hint-armed {
  transform: scale(1.06);
  transition: transform 120ms ease;
}

.swipe-hint-enter-active,
.swipe-hint-leave-active {
  transition: opacity 120ms ease;
}

.swipe-hint-enter-from,
.swipe-hint-leave-to {
  opacity: 0;
}

:global(.reduce-motion .swipe-hint-armed) {
  transform: none;
  transition: none;
}
</style>
