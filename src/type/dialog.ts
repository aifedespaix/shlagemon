import type { ButtonType } from './button'
import type { Character } from './character'

export interface DialogResponse {
  label: string
  imageUrl?: string
  nextId?: string
  action?: () => void
  type?: ButtonType
}

export interface DialogNode {
  id: string
  text: string
  responses: DialogResponse[]
  imageUrl?: string
  /**
   * Character speaking this line, when it differs from the dialog's main
   * character (e.g. someone cutting into the conversation).
   */
  speaker?: Character
}
