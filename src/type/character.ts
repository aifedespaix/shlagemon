export interface Character {
  id: string
  name: string
  gender: Gender
  /**
   * Icon class (UnoCSS icon) shown in place of a portrait, for characters
   * without an illustration in `public/characters/<id>/`.
   */
  icon?: string
}

type Gender = 'male' | 'female' | 'unknown'
