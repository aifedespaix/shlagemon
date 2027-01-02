/** Un pochoir prêt à poser, tel que le moteur de peinture le lit. */
export interface TagCut {
  id: string
  d?: string
  size: number
  line?: number
  text?: string[]
  font?: string
  /** Aucun pochoir : tag libre. */
  free?: boolean
  /** Signature : posée d'un appui, sans arroser. */
  stamp?: boolean
  strike?: string
  insert?: { at: string, letter: string }
  need: number
}

export const TAG_FONTS = [
  'Pochoir',
  'Marqueur',
  'Bombe',
  'Coulure',
  'Graff',
  'Bulles',
] as const
