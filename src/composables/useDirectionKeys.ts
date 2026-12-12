import type { MaybeRefOrGetter } from 'vue'
import { useEventListener } from '@vueuse/core'
import { toValue } from 'vue'

export type Direction4 = 'up' | 'right' | 'down' | 'left'

/** Ordre historique des jeux : 0 haut, 1 droite, 2 bas, 3 gauche. */
export const DIRECTIONS: readonly Direction4[] = ['up', 'right', 'down', 'left']

const KEY_TO_DIRECTION: Record<string, Direction4> = {
  arrowup: 'up',
  arrowright: 'right',
  arrowdown: 'down',
  arrowleft: 'left',
  // QWERTY (WASD) et AZERTY (ZQSD)
  w: 'up',
  z: 'up',
  d: 'right',
  s: 'down',
  a: 'left',
  q: 'left',
}

/** Direction associée à une touche, ou `null`. */
export function directionFromKey(key: string): Direction4 | null {
  return KEY_TO_DIRECTION[key.toLowerCase()] ?? null
}

/** Vrai quand la saisie appartient à un champ de texte : on ne la détourne pas. */
export function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el || typeof el.tagName !== 'string')
    return false
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable === true
}

export interface DirectionKeysOptions {
  /** Désactive l'écoute (partie gagnée, animation en cours...). */
  enabled?: MaybeRefOrGetter<boolean>
  /** Répète le mouvement quand la touche reste enfoncée (par défaut non). */
  repeat?: boolean
}

/**
 * Flèches, WASD et ZQSD pour déplacer dans un mini-jeu.
 *
 * L'écoute est en capture sur `window` : elle passe avant les raccourcis
 * globaux (I, S, M), dont S, et elle les neutralise seulement quand la touche
 * sert à jouer. Les champs de saisie et les combinaisons Ctrl/Alt/Méta sont
 * laissés tranquilles.
 */
export function useDirectionKeys(onDirection: (dir: Direction4) => void, options: DirectionKeysOptions = {}) {
  if (typeof window === 'undefined')
    return
  useEventListener(window, 'keydown', (event: KeyboardEvent) => {
    if (toValue(options.enabled) === false)
      return
    if (event.ctrlKey || event.altKey || event.metaKey || isTypingTarget(event.target))
      return
    const dir = directionFromKey(event.key)
    if (!dir)
      return
    event.preventDefault()
    event.stopPropagation()
    if (event.repeat && !options.repeat)
      return
    onDirection(dir)
  }, { capture: true })
}
