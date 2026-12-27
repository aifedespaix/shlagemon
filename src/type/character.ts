export interface Character {
  id: string
  name: string
  gender: Gender
  /**
   * Icon class (UnoCSS icon) shown in place of a portrait, for characters
   * without an illustration in `public/characters/<id>/`.
   */
  icon?: string
  /** Violet aura of the anomaly around the portrait. */
  aura?: boolean
}

type Gender = 'male' | 'female' | 'unknown'
