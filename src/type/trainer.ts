import type { Character } from './character'
import type { I18nKey } from './i18n'

export interface TrainerShlagemon {
  baseId: string
  level: number
}

export interface Trainer {
  id: string
  character: Character
  dialogBefore: I18nKey
  dialogAfter: I18nKey
  dialogDefeat?: I18nKey
  reward: number
  /** Attaque surprise d'anomalie : un roi ou une reine contaminé, sans récompense de roi. */
  ambush?: boolean
  shlagemons: (TrainerShlagemon | string)[]
}
