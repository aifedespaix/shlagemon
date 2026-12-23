import type { Item } from '~/type/item'

/** Objets à lancer en combat, depuis le pied de carte de son Shlagémon. */
export type ThrowableKind = 'grenade' | 'net' | 'diploma' | 'lid' | 'kebab'

export interface ThrowableItem extends Item {
  kind: ThrowableKind
  /** Sur qui il part. */
  target: 'enemy' | 'self'
  /** Potion hyper dont trois font cet objet à l'Établi. */
  from: string
}

const KEY = 'data.items.throwables'

// @unocss-include
function throwable(kind: ThrowableKind, target: ThrowableItem['target'], from: string, icon: string): ThrowableItem {
  return {
    id: `throw-${kind}`,
    name: `${KEY}.${kind}.name`,
    description: `${KEY}.${kind}.description`,
    details: `${KEY}.${kind}.details`,
    category: 'activable' as const,
    icon,
    iconClass: '',
    kind,
    target,
    from,
  }
}

export const throwables: ThrowableItem[] = [
  throwable('grenade', 'enemy', 'hyper-attack-potion', 'i-shlag:grenade'),
  throwable('net', 'enemy', 'hyper-capture-potion', 'i-shlag:net'),
  throwable('diploma', 'enemy', 'hyper-xp-potion', 'i-shlag:diploma'),
  throwable('lid', 'self', 'hyper-defense-potion', 'i-shlag:lid'),
  throwable('kebab', 'self', 'hyper-vitality-potion', 'i-shlag:kebab'),
]

export function isThrowable(id: string): boolean {
  return throwables.some(t => t.id === id)
}

/** Objets obtenus pour trois potions hyper identiques. */
export const THROW_BATCH = 5
