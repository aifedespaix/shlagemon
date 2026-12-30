import type { MaybeRefOrGetter } from 'vue'
import { useEventListener } from '@vueuse/core'
import { toValue } from 'vue'
import { isTypingTarget } from './useDirectionKeys'

/**
 * U ou Ctrl/Cmd+Z annule le dernier coup d'un mini-jeu. Les champs de saisie
 * gardent leur propre annulation.
 */
export function useUndoKeys(undo: () => void, enabled: MaybeRefOrGetter<boolean> = true) {
  if (typeof window === 'undefined')
    return
  useEventListener(window, 'keydown', (event: KeyboardEvent) => {
    if (!toValue(enabled) || event.altKey || event.shiftKey || isTypingTarget(event.target))
      return
    const key = event.key.toLowerCase()
    const chord = event.ctrlKey || event.metaKey
    if (key === 'u'
      ? chord
      : !(key === 'z' && chord)) {
      return
    }
    event.preventDefault()
    undo()
  })
}
