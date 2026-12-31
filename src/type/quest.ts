import type { PcLockedApp } from '~/data/pc/unlocks'
import type { LootTierId } from '~/type/lootbox'

/** Où mène le bouton « Y aller » d'une quête. */
export type QuestTarget
  = | { kind: 'zone', zone: string, king?: boolean, rematch?: boolean }
    | { kind: 'poi', poi: 'arena' | 'breeding' | 'dojo' | 'factory' | 'laboratory' | 'bar' | 'shop' | 'restHome' | 'couch' | 'poulailler' | 'emmosuce' | 'casino' | 'minigame' | 'palombiere' | 'workbench' | 'nightclub', zone?: string, app?: PcLockedApp }
    | { kind: 'missing' }
    | { kind: 'multiExp' }
    | { kind: 'villageF' }

export interface QuestStep {
  /** Identifiant unique et stable : il est enregistré dans la sauvegarde. */
  id: string
  /** Clé i18n et ses paramètres (les noms de zones sont traduits à l'affichage). */
  label: string
  zone?: string
  target?: QuestTarget
  /** Niveau de référence de la récompense. */
  level: number
  /** Une étape facultative ne bloque jamais la fin du chapitre. */
  optional?: boolean
}

export interface QuestChapter {
  id: string
  box: LootTierId
  steps: QuestStep[]
  /** Invisible (et non compté) tant que l'anomalie n'a pas frappé. */
  anomaly?: boolean
  /** L'épreuve finale : invisible avant son annonce, puis prioritaire. */
  final?: boolean
}

export interface ZoneBook {
  zone: string
  level: number
  species: string[]
}
