/**
 * Glisser-déposer entre des emplacements numérotés (`data-slot="n"`), à la souris
 * comme au doigt. Au doigt : appui long sur l'emplacement, ou tout de suite par sa
 * poignée. Le défilement du cadre reste possible tant que rien n'est soulevé.
 */
export interface SlotDragOptions {
  onDrop: (from: number, to: number) => void
}

const LONG_PRESS_MS = 260
/** Distance au-delà de laquelle un appui devient un glissement (souris) ou un défilement (doigt). */
const SLOP = 8
/** Bande, en haut et en bas du cadre, qui le fait défiler pendant un glissement. */
const EDGE = 56
const SCROLL_STEP = 9

export function useSlotDrag(
  root: Ref<HTMLElement | null>,
  scroller: Ref<HTMLElement | null>,
  options: SlotDragOptions,
) {
  const from = ref<number | null>(null)
  const over = ref<number | null>(null)
  const x = ref(0)
  const y = ref(0)

  let press: { index: number, x: number, y: number, touch: boolean, immediate: boolean } | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let frame = 0
  let stops: (() => void)[] = []

  function target(): number | null {
    const slot = document.elementFromPoint(x.value, y.value)?.closest<HTMLElement>('[data-slot]')
    return slot && root.value?.contains(slot)
      ? Number(slot.dataset.slot)
      : null
  }

  function autoScroll() {
    const box = scroller.value
    if (box) {
      const rect = box.getBoundingClientRect()
      if (y.value < rect.top + EDGE)
        box.scrollTop -= SCROLL_STEP
      else if (y.value > rect.bottom - EDGE)
        box.scrollTop += SCROLL_STEP
      over.value = target()
    }
    frame = requestAnimationFrame(autoScroll)
  }

  function lift() {
    if (!press)
      return
    clearTimeout(timer)
    from.value = press.index
    over.value = press.index
    navigator.vibrate?.(12)
    frame = requestAnimationFrame(autoScroll)
  }

  function end() {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    stops.forEach(stop => stop())
    stops = []
    press = null
    from.value = null
    over.value = null
  }

  /** Le relâchement d'un glissement ne doit pas aussi « cliquer » ce qui est dessous. */
  function swallowClick() {
    const swallow = (e: Event) => {
      e.stopPropagation()
      e.preventDefault()
    }
    window.addEventListener('click', swallow, { capture: true, once: true })
    setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0)
  }

  function onMove(e: PointerEvent) {
    if (!press)
      return
    x.value = e.clientX
    y.value = e.clientY
    if (from.value === null) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < SLOP)
        return
      // Au doigt, bouger avant l'appui long, c'est faire défiler.
      if (press.touch && !press.immediate)
        end()
      else
        lift()
      return
    }
    over.value = target()
  }

  function onUp() {
    const a = from.value
    if (a !== null) {
      const b = target()
      swallowClick()
      if (b !== null && b !== a)
        options.onDrop(a, b)
    }
    end()
  }

  function start(index: number, e: PointerEvent, immediate = false) {
    if (e.button !== 0 || press)
      return
    // Les boutons de la carte (infos, types, « Changer ») gardent leur rôle.
    if (!immediate && (e.target as HTMLElement).closest('button:not([data-drag]), a'))
      return
    const touch = e.pointerType !== 'mouse'
    press = {
      index,
      x: e.clientX,
      y: e.clientY,
      touch,
      immediate,
    }
    x.value = e.clientX
    y.value = e.clientY
    stops = [
      useEventListener(window, 'pointermove', onMove),
      useEventListener(window, 'pointerup', onUp),
      useEventListener(window, 'pointercancel', end),
      useEventListener(window, 'keydown', (k: KeyboardEvent) => {
        if (k.key === 'Escape')
          end()
      }),
      useEventListener(window, 'contextmenu', (c: Event) => c.preventDefault()),
    ]
    if (touch && !immediate)
      timer = setTimeout(lift, LONG_PRESS_MS)
  }

  // Non passif et posé d'avance : sinon le navigateur fait défiler pendant le glissement.
  useEventListener(root, 'touchmove', (e: TouchEvent) => {
    if ((from.value !== null || press?.immediate) && e.cancelable)
      e.preventDefault()
  }, { passive: false })

  onScopeDispose(end)

  return { from, over, x, y, start }
}
