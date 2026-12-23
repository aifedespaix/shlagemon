import type { Component } from 'vue'
import type { ItemId } from '~/data/items'
import type { LootGift, LootTierId } from '~/type/lootbox'

export type FestivalId
  = | 'nouvel-an' | 'nouvel-an-chinois' | 'saint-valentin' | 'saint-patrick' | 'premier-avril' | 'paques'
    | 'fete-de-la-musique' | 'quatorze-juillet' | 'ete' | 'rentree' | 'halloween' | 'beaujolais' | 'noel'

/** Ce qu'une fête peut booster. Branché dans `components/battle/Main.vue`. */
export type FestivalBonus = 'dollars' | 'xp' | 'shiny'

export interface FestivalQuest {
  /** Stable et unique dans la fête. */
  id: string
  /** `captures`, `wins`, `shiny`, `kings` ou une clé `tally` des succès (`hatch`, `rest`, `box`, `bjhand`…). */
  stat: string
  /** À faire depuis le début de la fête, pas depuis le début de la partie. */
  min: number
  /** Boîte offerte quand la quête est réclamée. */
  box: LootTierId
}

export interface Festival {
  id: FestivalId
  /** Premier et dernier jour (inclus) de l'édition qui commence l'année donnée. */
  dates: (year: number) => [Date, Date] | null
  /** Titre propre à l'édition, sous `data.festivals.<id>` ; `name` sinon. */
  nameKey?: (year: number) => string
  icon: string
  /** Couleur d'accent du bandeau (hex). */
  accent: string
  /** Multiplicateurs (1,25 = +25 %). */
  bonus?: Partial<Record<FestivalBonus, number>>
  /** Vide tant que la fête n'est pas codée : elle reste alors invisible. */
  quests?: FestivalQuest[]
  /** Coffre offert quand toutes les quêtes sont réclamées ; `extras` s'ajoute au tirage. */
  chest?: { tier: LootTierId, extras?: LootGift[] }
  /** Objet exclusif : dans le coffre, une seule fois par partie. */
  reward?: ItemId
  /** Musique d'accueil pendant la fête (fichier de `public/audio/musics/festival`, sans extension). */
  music?: string
  /** Décor plein écran (`pointer-events: none`, respecter `useReducedMotion`). */
  decor?: () => Promise<Component>
}
