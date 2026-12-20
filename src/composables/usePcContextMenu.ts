import type { InjectionKey, Ref } from 'vue'

/** One line of a context menu of the cybercafé computer. */
export interface PcMenuItem {
  id: string
  label: string
  /** UnoCSS icon class, e.g. `i-carbon:folder`. */
  icon?: string
  danger?: boolean
  disabled?: boolean
  /** Sub-menu, shown as a list under the line. */
  children?: PcMenuItem[]
  run?: () => void
}

export type PcMenuEntry = PcMenuItem | 'separator'

export interface PcMenuState {
  x: number
  y: number
  items: PcMenuEntry[]
}

interface PcContextMenu {
  state: Ref<PcMenuState | null>
  open: (x: number, y: number, items: PcMenuEntry[]) => void
  close: () => void
}

const KEY: InjectionKey<PcContextMenu> = Symbol('pcContextMenu')

/** Time a finger must stay down to open the menu, like a right click. */
export const LONG_PRESS_MS = 500
const MOVE_TOLERANCE = 8

/** Called once by the computer screen: holds the menu that is open. */
export function providePcContextMenu(): PcContextMenu {
  const state = ref<PcMenuState | null>(null)
  const menu: PcContextMenu = {
    state,
    open: (x, y, items) => {
      state.value = items.length
        ? { x, y, items }
        : null
    },
    close: () => {
      state.value = null
    },
  }
  provide(KEY, menu)
  return menu
}

/**
 * Event handlers that open a menu on a right click, or on a long press with a
 * finger. Bind them to an element with `v-bind`. The element's own menu wins
 * over the one of the surface behind it.
 */
export function usePcContextMenu(provided?: PcContextMenu) {
  const menu = provided ?? inject(KEY, null)
  let press: { timer: ReturnType<typeof setTimeout>, x: number, y: number, fired: boolean } | null = null

  function cancel() {
    if (press)
      clearTimeout(press.timer)
  }

  function handlers(getItems: () => PcMenuEntry[]) {
    return {
      onContextmenu(event: MouseEvent) {
        if (!menu)
          return
        event.preventDefault()
        event.stopPropagation()
        menu.open(event.clientX, event.clientY, getItems())
      },
      onPointerdown(event: PointerEvent) {
        if (!menu || event.pointerType === 'mouse')
          return
        event.stopPropagation()
        cancel()
        const { clientX: x, clientY: y } = event
        const current = {
          x,
          y,
          fired: false,
          timer: setTimeout(() => {
            current.fired = true
            navigator.vibrate?.(10)
            menu.open(x, y, getItems())
          }, LONG_PRESS_MS),
        }
        press = current
      },
      onPointermove(event: PointerEvent) {
        if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > MOVE_TOLERANCE)
          cancel()
      },
      onPointerup() {
        cancel()
        if (press?.fired) {
          const done = press
          setTimeout(() => {
            if (press === done)
              press = null
          }, 400)
        }
      },
      onPointercancel: cancel,
      /** The click that follows a long press must not open the file. */
      onClickCapture(event: MouseEvent) {
        if (press?.fired) {
          event.preventDefault()
          event.stopPropagation()
          press = null
        }
      },
    }
  }

  return {
    handlers,
    close: () => menu?.close(),
  }
}

/** The menu that is open, for the component that draws it. */
export function usePcContextMenuHost(): PcContextMenu {
  const menu = inject(KEY, null)
  if (!menu)
    throw new Error('usePcContextMenuHost needs providePcContextMenu above it')
  return menu
}
