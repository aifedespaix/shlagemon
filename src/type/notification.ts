/**
 * Notification history of the game: every message the player is told about
 * (pop-up or not) is kept in a journal with a category, an importance and,
 * sometimes, a shortcut.
 */

/** Categories of the journal, each with its own color and icon. */
export const NOTIFICATION_CATEGORIES = [
  'shlagemon',
  'breeding',
  'market',
  'money',
  'achievement',
  'combat',
  'system',
] as const
export type NotificationCategory = typeof NOTIFICATION_CATEGORIES[number]

/** 0 = trace only, 1 = useful to know, 2 = something to do. */
export type NotificationLevel = 0 | 1 | 2
export const NOTIFICATION_LEVELS = [0, 1, 2] as const satisfies readonly NotificationLevel[]

/** Panels a shortcut can open. */
export type NotificationPanelTarget
  = | 'inventory'
    | 'achievements'
    | 'dex'
    | 'map'
    | 'lootbox'
    /** Sheet of a Shlagémon (needs `ref` = its id). */
    | 'shlagemon'
    /** Active potions modal, where the automatic renewal is set. */
    | 'boost'
    /** Multi-EXP modal. */
    | 'multiExp'
    /** Écran des statistiques (Shlagédex complet). */
    | 'stats'

/** Shortcut attached to a notification. */
export type NotificationAction
  = | {
    /** Travels to a zone with the usual map animation, without opening any interface. */
    kind: 'travel'
    zoneId: string
    label: string
  }
  | {
    kind: 'open'
    target: NotificationPanelTarget
    /** Inventory only: item category tab to show (the search is cleared). */
    tab?: string
    /** Which item to show: a Shlagémon id (`shlagemon`) or an achievement id (`achievements`). */
    ref?: string
    label: string
  }

/** One line of the journal. */
export interface NotificationEntry {
  id: number
  category: NotificationCategory
  level: NotificationLevel
  text: string
  /** Last time the message was received (ms). */
  at: number
  /** How many times the same message arrived in a row. */
  count: number
  read: boolean
  pinned: boolean
  action?: NotificationAction
}

/** What the game gives to `notify`. */
export interface NotificationInput {
  category: NotificationCategory
  level: NotificationLevel
  text: string
  action?: NotificationAction
  /** Pops up even at level 0 (feedback of a button the player has just pressed). */
  pop?: boolean
  /** Plays the achievement sound instead of the default one. */
  achievement?: boolean
}
