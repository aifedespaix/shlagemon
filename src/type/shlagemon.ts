import type { I18nKey } from './i18n'
import type { ShlagemonEvolution } from './shlagemonEvolution'
import type { ShlagemonType } from './shlagemonType'
import type { Stats } from './stats'
import type { EnemyKit } from '~/utils/enemyKit'
import type { Genes } from '~/utils/genes'
import type { ImplantLevels } from '~/utils/implants'
import type { MonRecord } from '~/utils/monRecord'

export type Sex = 'male' | 'female'

export type Speciality
  = 'legendary'
    | 'unique'
    | 'evolution0'
    | 'evolution1'
    | 'evolution2'

export interface BaseShlagemon {
  id: string
  name: I18nKey
  description: I18nKey
  /**
   * Primary and optional secondary type of the Shlagémon.
   * The first element represents the main type.
   */
  types: ShlagemonType[]
  /** @deprecated Temporary legacy field */
  evolution?: ShlagemonEvolution
  /**
   * Possible evolutions for this Shlagémon.
   * Multiple options can be provided.
   */
  evolutions?: ShlagemonEvolution[]
  speciality: Speciality
}

export type CaptureProfile = 'default' | 'legendary'

/** Hors zone : d'où vient un Shlagémon obtenu autrement qu'en combat sauvage. */
export type CaptureSource = 'starter' | 'egg' | 'gift' | 'item'

/**
 * Où a été obtenu le Shlagémon : soit une zone (`zoneId`), soit une source
 * (`source`). `baseId` est l'espèce telle qu'elle a été obtenue : si elle
 * diffère de l'espèce actuelle, c'est une évolution. Absent sur les anciennes
 * sauvegardes (origine inconnue).
 */
export interface CaptureOrigin {
  zoneId?: string
  source?: CaptureSource
  baseId?: string
}

export interface DexShlagemon extends Stats {
  id: string
  /** Potions d'un adversaire de dresseur (jamais sauvegardé). */
  kit?: EnemyKit
  base: BaseShlagemon
  baseStats: Stats
  /** Tirage individuel PV/attaque/défense en % (voir utils/genes). */
  genes?: Genes
  /**
   * ISO string representing the first time this Shlagémon was obtained.
   */
  captureDate: string
  /** Origine de la première capture, conservée à l'évolution. */
  captureOrigin?: CaptureOrigin
  /**
   * Number of times this Shlagémon has been captured or created via evolution.
   */
  captureCount: number
  lvl: number
  xp: number
  rarity: number
  sex: Sex
  isShiny: boolean
  /**
   * Ultra shiny : forme rarissime de l'anomalie (affichée plus grande, teinte animée).
   * Sur un ennemi, il s'agit d'un mini-boss ; sur un Shlagémon possédé, c'est la forme affichée.
   */
  isUltra?: boolean
  /** La forme ultra shiny a été capturée : on peut la montrer ou la cacher. */
  ultraUnlocked?: boolean
  hpCurrent: number
  allowEvolution: boolean
  /**
   * ID of the item currently held by the Shlagémon, if any.
   */
  heldItemId?: string | null

  /**
   * When true, the rarity of this Shlagémon will always match its level.
   * Useful for the starter whose rarity scales with leveling.
   */
  rarityFollowsLevel?: boolean

  /**
   * Indicates that the player has not viewed or activated this Shlagémon yet.
   * Used to display a "new" badge in the dex until acknowledged.
   */
  isNew?: boolean

  /**
   * Mis de côté dans le Shlagédex (« Terminé ») : plus d'objectif à poursuivre.
   * N'enlève rien : le Shlagémon reste possédé, dans l'équipe et jouable.
   */
  /** Favori : gardé pour l'XP ou la capture, jamais proposé ni rangé en Terminé. */
  favorite?: boolean
  finished?: boolean
  /** Rangé sur proposition des règles (donc re-proposable si les objectifs changent). */
  finishedByRule?: boolean

  /**
   * True when the Shlagémon is temporarily unavailable because it is engaged
   * in dojo training or breeding. Busy monsters cannot be activated in the
   * Shlagédex but remain selectable for other interactions.
   */
  busy: boolean

  /**
   * Override used to adjust capture formulas for special encounters.
   *
   * Legendary laboratory fights now reuse legendary capture odds even when
   * facing non-legendary specimens. This flag allows us to opt into that
   * behaviour without mutating the shared base definition.
   */
  captureProfile?: CaptureProfile

  /**
   * Cybernetic implants bought at Étron Muscle's Giga-Usine, by implant id.
   * Missing means level 0.
   */
  implants?: ImplantLevels

  /**
   * Ids des espèces adverses déjà battues par ce Shlagémon (bonus caché,
   * voir utils/speciesBonus). Absent sur les anciennes sauvegardes.
   */
  defeatedSpecies?: string[]

  /**
   * Fatigue (0-100) mesurée à `fatigueAt` ; elle redescend toute seule avec le
   * temps (voir utils/fatigue). Absent = reposé.
   */
  fatigue?: number
  /** Horodatage (ms) auquel `fatigue` a été mesurée. */
  fatigueAt?: number
  /** Épuisé jusqu'à cet horodatage (ms) : plus d'XP multi-EXP, dégâts divisés. */
  exhaustedUntil?: number
  /** Au repos à l'auberge « Au Veau Couché » (récupération accélérée). */
  resting?: boolean
  /**
   * Stats écrasées par une arnaque de Slip Road : à 1 pour toujours, quels que
   * soient le niveau et la rareté (voir `applyCurrentStats`).
   */
  sabotage?: { attack?: boolean, defense?: boolean }
  /** Ne gagne aucune expérience jusqu'à cet horodatage (ms), arnaque de Slip Road. */
  xpFrozenUntil?: number
  /** Compteurs de l'écran de statistiques (voir utils/monRecord). */
  record?: MonRecord
  /** XP bloquée par le joueur : le niveau ne bouge plus (utile comme principal d'une zone). */
  xpLocked?: boolean
}
