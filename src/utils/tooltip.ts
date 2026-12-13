import type { Directive, DirectiveBinding } from 'vue'
import { autoUpdate, computePosition, flip, offset, shift } from '@floating-ui/dom'

/**
 * Directive `v-tooltip` maison : un seul nœud partagé, des écouteurs délégués sur
 * le document (donc un coût constant quel que soit le nombre d'usages).
 *
 * API (identique à l'ancienne floating-vue) :
 *  - `v-tooltip="'texte'"` ou `v-tooltip="{ content, html, popperClass, placement, triggers, shown }"` ;
 *  - modificateurs de placement : `.top` `.bottom` `.left` `.right` (+ `-start` / `-end`) ;
 *  - contenu vide / `undefined` : pas d'infobulle.
 *
 * Déclencheurs (`triggers`, défaut `hover` `focus` `touch`) :
 *  - `hover` : souris/stylet uniquement (jamais le survol émulé du tactile) ;
 *  - `focus` : focus clavier (`:focus-visible`) ;
 *  - `touch` : appui long (450 ms) ; le clic qui suit le relâchement est avalé ;
 *  - `click` : bascule au clic/tap.
 * Échap ferme. `shown: true` force l'ouverture (programmatique).
 */

export type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right'
  | 'top-start' | 'top-end' | 'bottom-start' | 'bottom-end'
  | 'left-start' | 'left-end' | 'right-start' | 'right-end'
export type TooltipTrigger = 'hover' | 'focus' | 'touch' | 'click'

export interface TooltipOptions {
  content?: string | number | null | false
  html?: boolean
  popperClass?: string
  placement?: TooltipPlacement
  triggers?: TooltipTrigger[]
  shown?: boolean
}
export type TooltipValue = string | number | null | undefined | false | TooltipOptions

export interface TooltipRuntime {
  /** Le joueur masque-t-il les infobulles au clic/tap ailleurs ? */
  autoHide: () => boolean
  /** Écran tactile (durée d'affichage après un appui long). */
  isMobile: () => boolean
}

interface Entry {
  content: string
  html: boolean
  popperClass: string
  placement: TooltipPlacement
  triggers: TooltipTrigger[]
  shown: boolean
}

const SHOW_DELAY = 200
const LONG_PRESS = 450
const LONG_PRESS_SLOP = 10
const MOBILE_LINGER = 2250
const HOST_ID = 'tooltip-host'
const PLACEMENT_RE = /^(?:top|bottom|left|right)(?:-start|-end)?$/

const entries = new WeakMap<Element, Entry>()
const ids = { n: 0 }
let runtime: TooltipRuntime = {
  autoHide: () => true,
  isMobile: () => false,
}
let installed = false
let node: HTMLElement | null = null
let current: HTMLElement | null = null
let stopAuto: (() => void) | null = null
let showTimer: ReturnType<typeof setTimeout> | undefined
let lingerTimer: ReturnType<typeof setTimeout> | undefined
let press: { el: HTMLElement, x: number, y: number, timer: ReturnType<typeof setTimeout> } | null = null
let longPressed = false
let swallowClickUntil = 0

export function parseTooltip(binding: Pick<DirectiveBinding<TooltipValue>, 'value' | 'modifiers'>): Entry | null {
  const v = binding.value
  const opts: TooltipOptions = v && typeof v === 'object'
    ? v
    : { content: v as string | number | null | undefined | false }
  const content = opts.content === undefined || opts.content === null || opts.content === false
    ? ''
    : String(opts.content)
  if (!content.trim())
    return null
  const mod = Object.keys(binding.modifiers ?? {}).find(k => PLACEMENT_RE.test(k)) as TooltipPlacement | undefined
  return {
    content,
    html: !!opts.html,
    popperClass: opts.popperClass ?? '',
    placement: opts.placement ?? mod ?? 'top',
    triggers: opts.triggers ?? ['hover', 'focus', 'touch'],
    shown: !!opts.shown,
  }
}

function ensureNode(): HTMLElement {
  if (node?.isConnected)
    return node
  node = document.createElement('div')
  node.className = 'tt'
  node.setAttribute('role', 'tooltip')
  node.dataset.open = 'false'
  ;(document.getElementById(HOST_ID) ?? document.body).appendChild(node)
  return node
}

function nearest(target: EventTarget | null): HTMLElement | null {
  let el = target instanceof Element
    ? target
    : null
  while (el) {
    if (entries.has(el))
      return el as HTMLElement
    el = el.parentElement
  }
  return null
}

function clearTimers() {
  clearTimeout(showTimer)
  clearTimeout(lingerTimer)
  showTimer = lingerTimer = undefined
}

export function hideTooltip() {
  clearTimers()
  stopAuto?.()
  stopAuto = null
  if (current) {
    if (current.getAttribute('aria-describedby') === node?.id)
      current.removeAttribute('aria-describedby')
    current = null
  }
  if (node) {
    node.dataset.open = 'false'
    node.textContent = ''
  }
}

function paint(el: HTMLElement, entry: Entry) {
  const n = ensureNode()
  n.className = `tt ${entry.popperClass}`.trim()
  if (entry.html)
    n.innerHTML = entry.content
  else
    n.textContent = entry.content
  if (!n.id)
    n.id = `tt-${++ids.n}`
  el.setAttribute('aria-describedby', n.id)
}

function place(el: HTMLElement, entry: Entry) {
  const n = ensureNode()
  void computePosition(el, n, {
    strategy: 'fixed',
    placement: entry.placement,
    middleware: [
      offset(6),
      flip({ padding: 8 }),
      shift({ padding: 8 }),
    ],
  }).then(({ x, y }) => {
    if (current !== el)
      return
    n.style.left = `${Math.round(x)}px`
    n.style.top = `${Math.round(y)}px`
  })
}

function show(el: HTMLElement) {
  const entry = entries.get(el)
  if (!entry)
    return
  clearTimeout(showTimer)
  if (current && current !== el)
    hideTooltip()
  current = el
  paint(el, entry)
  const n = ensureNode()
  n.dataset.open = 'true'
  stopAuto?.()
  stopAuto = autoUpdate(el, n, () => {
    if (!el.isConnected)
      return hideTooltip()
    place(el, entry)
  })
}

function scheduleShow(el: HTMLElement, delay: number) {
  clearTimeout(showTimer)
  // Une infobulle déjà ouverte : on enchaîne sans délai.
  const wait = current ? 0 : delay
  if (wait === 0)
    show(el)
  else
    showTimer = setTimeout(show, wait, el)
}

function cancelPress() {
  if (press)
    clearTimeout(press.timer)
  press = null
}

function onOver(e: PointerEvent) {
  if (e.pointerType === 'touch')
    return
  const el = nearest(e.target)
  if (!el || el === current)
    return
  const entry = entries.get(el)!
  if (entry.triggers.includes('hover'))
    scheduleShow(el, SHOW_DELAY)
}

function onOut(e: PointerEvent) {
  if (e.pointerType === 'touch')
    return
  const from = nearest(e.target)
  if (!from)
    return
  const to = nearest(e.relatedTarget)
  if (to === from)
    return
  clearTimeout(showTimer)
  if (current === from && !entries.get(from)?.shown && !entries.get(from)?.triggers.includes('click'))
    hideTooltip()
}

function onFocusIn(e: FocusEvent) {
  const el = nearest(e.target)
  const entry = el && entries.get(el)
  if (!el || !entry || !entry.triggers.includes('focus'))
    return
  let visible = true
  try {
    visible = (e.target as Element).matches(':focus-visible')
  }
  catch {}
  if (visible)
    scheduleShow(el, 0)
}

function onFocusOut(e: FocusEvent) {
  const el = nearest(e.target)
  if (el && current === el && !entries.get(el)?.shown)
    hideTooltip()
}

function onDown(e: PointerEvent) {
  const el = nearest(e.target)
  // Appui ailleurs : on ferme (tactile) ; sur la cible : un clic souris ferme si autoHide.
  if (current && el !== current && !entries.get(current)?.shown) {
    hideTooltip()
  }
  else if (current && el === current && e.pointerType !== 'touch' && runtime.autoHide()
    && !entries.get(el)?.triggers.includes('click')) {
    hideTooltip()
  }
  if (!el || e.pointerType !== 'touch')
    return
  const entry = entries.get(el)!
  if (!entry.triggers.includes('touch'))
    return
  cancelPress()
  press = {
    el,
    x: e.clientX,
    y: e.clientY,
    timer: setTimeout(() => {
      press = null
      longPressed = true
      show(el)
    }, LONG_PRESS),
  }
}

function onMove(e: PointerEvent) {
  if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > LONG_PRESS_SLOP)
    cancelPress()
}

function onUp(e: PointerEvent) {
  if (e.pointerType !== 'touch')
    return
  const pending = press
  cancelPress()
  if (pending)
    return // appui bref : c'est un tap normal
  if (longPressed) {
    // Appui long abouti : le clic synthétique qui suit ne doit pas déclencher l'action.
    longPressed = false
    swallowClickUntil = Date.now() + 400
    clearTimeout(lingerTimer)
    if (runtime.autoHide())
      lingerTimer = setTimeout(hideTooltip, MOBILE_LINGER)
  }
}

function onClickCapture(e: MouseEvent) {
  if (swallowClickUntil > Date.now()) {
    swallowClickUntil = 0
    e.stopImmediatePropagation()
    e.preventDefault()
    return
  }
  const el = nearest(e.target)
  const entry = el && entries.get(el)
  if (!el || !entry || !entry.triggers.includes('click'))
    return
  if (current === el) {
    hideTooltip()
    return
  }
  show(el)
  clearTimeout(lingerTimer)
  if (runtime.autoHide())
    lingerTimer = setTimeout(hideTooltip, MOBILE_LINGER)
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && current)
    hideTooltip()
}

function onContextMenu(e: Event) {
  // Android : l'appui long ouvre le menu contextuel natif par-dessus l'infobulle.
  if (press || longPressed || swallowClickUntil > Date.now())
    e.preventDefault()
}

function install() {
  if (installed || typeof document === 'undefined')
    return
  installed = true
  const o = { capture: true }
  document.addEventListener('pointerover', onOver, o)
  document.addEventListener('pointerout', onOut, o)
  document.addEventListener('focusin', onFocusIn)
  document.addEventListener('focusout', onFocusOut)
  document.addEventListener('pointerdown', onDown, o)
  document.addEventListener('pointermove', onMove, { capture: true, passive: true })
  document.addEventListener('pointerup', onUp, o)
  document.addEventListener('pointercancel', cancelPress, o)
  document.addEventListener('click', onClickCapture, o)
  document.addEventListener('keydown', onKey, o)
  document.addEventListener('contextmenu', onContextMenu, o)
  window.addEventListener('blur', hideTooltip)
}

function sync(el: HTMLElement, binding: DirectiveBinding<TooltipValue>) {
  const entry = parseTooltip(binding)
  if (!entry) {
    entries.delete(el)
    if (current === el)
      hideTooltip()
    return
  }
  entries.set(el, entry)
  if (current === el) {
    if (entry.triggers.length === 0 && !entry.shown)
      return hideTooltip()
    paint(el, entry)
    place(el, entry)
  }
  else if (entry.shown) {
    show(el)
  }
}

export const tooltipDirective: Directive<HTMLElement, TooltipValue> = {
  mounted(el, binding) {
    install()
    sync(el, binding)
  },
  updated(el, binding) {
    sync(el, binding)
  },
  unmounted(el) {
    entries.delete(el)
    if (current === el)
      hideTooltip()
  },
  getSSRProps: () => ({}),
}

/**
 * Same as `v-tooltip` for an element Vue does not render (a Leaflet marker).
 * Call it again to change the content; an empty value removes the tooltip.
 */
export function setTooltip(el: HTMLElement, value: TooltipValue, modifiers: Record<string, boolean> = {}) {
  install()
  sync(el, { value, modifiers } as DirectiveBinding<TooltipValue>)
}

export function setTooltipRuntime(r: TooltipRuntime) {
  runtime = r
}
