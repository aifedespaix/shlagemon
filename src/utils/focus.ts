/**
 * Resolves a template ref to a focusable DOM element.
 *
 * A ref may hold a DOM element, a component instance (use its `$el`) or nothing.
 *
 * @param target - Value of a template ref.
 * @returns The focusable element, or `null` when none can be resolved.
 */
export function resolveFocusable(target: unknown): HTMLElement | null {
  if (!target || typeof target !== 'object')
    return null
  const candidate = typeof (target as { focus?: unknown }).focus === 'function'
    ? target
    : (target as { $el?: unknown }).$el
  return candidate && typeof (candidate as { focus?: unknown }).focus === 'function'
    ? candidate as HTMLElement
    : null
}

/**
 * Focuses an element or component ref without ever throwing.
 *
 * @param target - Value of a template ref (element, component instance, null).
 * @param options - Options forwarded to `focus()`.
 */
export function safeFocus(target: unknown, options?: FocusOptions): void {
  resolveFocusable(target)?.focus(options)
}
