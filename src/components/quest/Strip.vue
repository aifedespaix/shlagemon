<script setup lang="ts">
/**
 * Ligne qui défile en largeur : molette, glisser à la souris, doigt et flèches
 * du clavier. Le défilement se cale sur les tuiles et les bords s'estompent
 * tant qu'il reste quelque chose à voir de ce côté.
 */
const props = defineProps<{
  label: string
  /** Tuile à garder visible. */
  active?: string
}>()

const el = ref<HTMLElement>()
const atStart = ref(true)
const atEnd = ref(true)
/** Le calage CSS est suspendu pendant la molette et le glisser, qu'il contrarierait. */
const free = ref(false)

function update() {
  const node = el.value
  if (!node)
    return
  atStart.value = node.scrollLeft <= 1
  atEnd.value = node.scrollLeft >= node.scrollWidth - node.clientWidth - 1
}
useResizeObserver(el, update)

const tiles = () => Array.from(el.value?.children ?? []) as HTMLElement[]
function smooth(): ScrollBehavior {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
    || document.documentElement.classList.contains('reduce-motion')
    ? 'auto'
    : 'smooth'
}

/** Pose la tuile la plus proche contre le bord gauche, ou va au bout. */
let settleTimer: ReturnType<typeof setTimeout> | undefined
function settle() {
  const node = el.value
  if (!node)
    return
  const max = node.scrollWidth - node.clientWidth
  const [first] = tiles()
  const stops = [
    ...tiles().map(t => Math.min(max, t.offsetLeft - first.offsetLeft)),
    max,
  ]
  const left = stops.reduce((best, s) => Math.abs(s - node.scrollLeft) < Math.abs(best - node.scrollLeft)
    ? s
    : best, 0)
  node.scrollTo({
    left,
    behavior: smooth(),
  })
  clearTimeout(settleTimer)
  settleTimer = setTimeout(() => free.value = false, 400)
}

function onWheel(e: WheelEvent) {
  const node = el.value
  // Le défilement horizontal natif (pavé tactile, Maj + molette) reste tel quel.
  if (!node || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || node.scrollWidth <= node.clientWidth)
    return
  e.preventDefault()
  free.value = true
  // Certaines souris comptent en lignes et non en pixels.
  node.scrollLeft += e.deltaY * (e.deltaMode === 1
    ? 24
    : 1)
  clearTimeout(settleTimer)
  settleTimer = setTimeout(settle, 160)
}

let drag: { x: number, left: number, moved: boolean } | null = null
const dragging = ref(false)
function onPointerDown(e: PointerEvent) {
  // Au doigt, le navigateur fait déjà mieux.
  if (e.pointerType !== 'mouse' || e.button !== 0 || !el.value)
    return
  drag = { x: e.clientX, left: el.value.scrollLeft, moved: false }
}
function onPointerMove(e: PointerEvent) {
  if (!drag || !el.value)
    return
  const dx = e.clientX - drag.x
  if (!drag.moved) {
    // En dessous, c'est un clic qui a un peu tremblé.
    if (Math.abs(dx) < 5)
      return
    drag.moved = true
    dragging.value = true
    free.value = true
    clearTimeout(settleTimer)
    el.value.setPointerCapture(e.pointerId)
  }
  el.value.scrollLeft = drag.left - dx
}
/** Un glisser ne choisit pas la tuile sous la souris quand on la lâche. */
let swallowClick = false
function onPointerUp() {
  if (drag?.moved) {
    swallowClick = true
    setTimeout(() => swallowClick = false)
    settle()
  }
  drag = null
  dragging.value = false
}
function onClick(e: MouseEvent) {
  if (!swallowClick)
    return
  e.stopPropagation()
  e.preventDefault()
}

function onKeydown(e: KeyboardEvent) {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
  if (!step)
    return
  const list = tiles()
  const next = list[list.indexOf(document.activeElement as HTMLElement) + step]
  if (!next)
    return
  e.preventDefault()
  next.focus()
  next.click()
}

/** La tuile choisie reste entière et hors des bords estompés. */
function reveal() {
  const node = el.value
  const tile = tiles().find(t => t.getAttribute('aria-selected') === 'true')
  if (!node || !tile)
    return
  const left = tile.offsetLeft - tiles()[0].offsetLeft
  if (left < node.scrollLeft) {
    node.scrollTo({
      left,
      behavior: smooth(),
    })
  }
  else if (left + tile.offsetWidth > node.scrollLeft + node.clientWidth) {
    node.scrollTo({
      left: left + tile.offsetWidth - node.clientWidth,
      behavior: smooth(),
    })
  }
}
watch(() => props.active, () => nextTick(reveal))
onMounted(() => nextTick(() => {
  reveal()
  update()
}))
onUpdated(update)
onBeforeUnmount(() => clearTimeout(settleTimer))

const mask = computed(() => {
  const from = atStart.value
    ? 'black 0'
    : 'transparent 0, black 2rem'
  const to = atEnd.value
    ? 'black 100%'
    : 'black calc(100% - 2rem), transparent 100%'
  return `linear-gradient(to right, ${from}, ${to})`
})
</script>

<template>
  <!-- `overflow-x-scroll` : la place de la barre est prise même quand rien ne défile. -->
  <div
    ref="el"
    class="tiny-scrollbar min-w-0 flex select-none gap-1 overflow-x-scroll overscroll-x-contain pb-1"
    :class="[free ? '' : 'snap-x snap-mandatory', dragging ? 'cursor-grabbing' : '']"
    :style="{ maskImage: mask, WebkitMaskImage: mask }"
    role="listbox"
    :aria-label="label"
    @scroll.passive="update"
    @wheel="onWheel"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @click.capture="onClick"
    @keydown="onKeydown"
    @dragstart.prevent
  >
    <slot />
  </div>
</template>
