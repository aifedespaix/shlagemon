import type { TypeName } from '~/type'
import type { I18nKey } from '~/type/i18n'
import { attackWearables } from './items/wearables/attackRing'
import { croakKing } from './items/wearables/croakKing'
import { cuckRing } from './items/wearables/cuckRing'
import { defenseWearables } from './items/wearables/defenseRing'
import { preyAmulet } from './items/wearables/preyAmulet'
import { vitalityWearables } from './items/wearables/vitalityRing'
import { xpWearables } from './items/wearables/xpRing'

/**
 * Mélanges secrets : un objet tenu, un état (ivresse, potion, nuit) et parfois
 * un type de Shlagémon donnent un effet en plus, jamais écrit sur les objets.
 * Le joueur les apprend par les ragots du comptoir et les énigmes du carnet.
 */

/** Visiteur attiré par un mélange : une espèce d'un des types, venue d'une zone ouverte. */
export interface ComboLure {
  readonly types: readonly TypeName[]
  /** Chance par rencontre sauvage. */
  readonly chance: number
  /** Chance que le visiteur soit shiny. */
  readonly shinyChance: number
}

export interface ComboEffects {
  /** Multiplicateur des coups automatiques du porteur. */
  readonly damage?: number
  readonly xp?: number
  readonly money?: number
  /** Chance en plus qu'un sauvage soit shiny. */
  readonly shiny?: number
  readonly lure?: ComboLure
}

/** Ce que le jeu sait du combattant et du joueur à un instant donné. */
export interface ComboContext {
  readonly heldItemId: string | null | undefined
  readonly types: readonly string[]
  /** 0 = sobre, 5 = complètement fait. */
  readonly drunkLevel: number
  /** Une potion d'attaque agit. */
  readonly attackPotion: boolean
  /** Heure locale, 0-23. */
  readonly hour: number
}

export interface Combo {
  readonly id: string
  readonly name: I18nKey
  /** Énigme affichée tant que le mélange n'est pas trouvé. */
  readonly hint: I18nKey
  readonly recipe: I18nKey
  readonly effect: I18nKey
  readonly icon: string
  readonly matches: (context: ComboContext) => boolean
  readonly effects: ComboEffects
}

/** La nuit, pour les mélanges : de 22 h à 5 h. */
export function isComboNight(hour: number): boolean {
  return hour >= 22 || hour < 5
}

const ids = (items: readonly { id: string }[]) => new Set(items.map(i => i.id))
const ATTACK = ids(attackWearables)
const DEFENSE = ids(defenseWearables)
const VITALITY = ids(vitalityWearables)
const XP = ids(xpWearables)

const holds = (context: ComboContext, family: ReadonlySet<string>) => !!context.heldItemId && family.has(context.heldItemId)
const isOfType = (context: ComboContext, ...types: TypeName[]) => types.some(t => context.types.includes(t))

function combo(id: string, icon: string, matches: Combo['matches'], effects: ComboEffects): Combo {
  const key = (part: string) => `data.combos.${id}.${part}` as I18nKey
  return {
    id,
    name: key('name'),
    hint: key('hint'),
    recipe: key('recipe'),
    effect: key('effect'),
    icon,
    matches,
    effects,
  }
}

export const combos: readonly Combo[] = [
  // Les deux premiers sont joués par stores/battle.ts et utils/cuckRing.ts : ici on ne fait que les révéler.
  combo('cuckDrunk', 'i-game-icons:ring', c => c.heldItemId === cuckRing.id && c.drunkLevel > 0, {}),
  combo('cuckSober', 'i-game-icons:ring', c => c.heldItemId === cuckRing.id && c.drunkLevel === 0, {}),
  combo('barPhilosophy', 'i-game-icons:brain', c => holds(c, XP) && isOfType(c, 'psy') && c.drunkLevel >= 1, { xp: 1.25 }),
  combo('barFight', 'i-game-icons:punch-blast', c => holds(c, ATTACK) && isOfType(c, 'combat') && c.drunkLevel >= 2, {
    damage: 1.3,
    lure: {
      types: ['combat'],
      chance: 0.05,
      shinyChance: 0.05,
    },
  }),
  combo('pond', 'i-game-icons:frog', c => c.heldItemId === preyAmulet.id && isOfType(c, 'eau') && c.drunkLevel === 0, {
    lure: {
      types: ['eau', 'poison'],
      chance: 0.08,
      shinyChance: 0.1,
    },
  }),
  combo('fairyBall', 'i-game-icons:fairy-wand', c => holds(c, VITALITY) && isOfType(c, 'fee') && c.drunkLevel >= 1, {
    money: 1.5,
    lure: {
      types: ['fee'],
      chance: 0.06,
      shinyChance: 0.1,
    },
  }),
  combo('nightShift', 'i-game-icons:ghost', c => holds(c, DEFENSE) && isOfType(c, 'spectre', 'darksasuke') && isComboNight(c.hour), {
    damage: 1.15,
    lure: {
      types: ['spectre', 'darksasuke'],
      chance: 0.08,
      shinyChance: 0.1,
    },
  }),
  combo('molotov', 'i-game-icons:molotov', c => c.attackPotion && isOfType(c, 'feu', 'poison') && c.drunkLevel >= 2, { damage: 1.25 }),
  combo('crown', 'i-game-icons:crown', c => c.heldItemId === croakKing.id && c.drunkLevel >= 4, { shiny: 0.03 }),
]

export function activeCombos(context: ComboContext): Combo[] {
  return combos.filter(c => c.matches(context))
}

/** Produit des multiplicateurs d'un effet parmi les mélanges actifs. */
export function comboFactor(active: readonly Combo[], key: 'damage' | 'xp' | 'money'): number {
  return active.reduce((total, c) => total * (c.effects[key] ?? 1), 1)
}
