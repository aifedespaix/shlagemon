/** Ancien axe rôle + couleur, remplacé par `ButtonVariantName` × `ButtonTone`. */
export type ButtonType
  = | 'primary'
    | 'valid'
    | 'danger'
    | 'ghost'
    | 'icon'
    | 'menu'
    | 'default'

/** Sens du bouton : avancer, retour/annuler, perte, défi, récompense. */
export type ButtonTone = 'brand' | 'neutral' | 'danger' | 'boss' | 'ok'

/** Importance du bouton : action principale, secondaire, alternative, tertiaire. */
export type ButtonVariantName = 'plain' | 'tonal' | 'outline' | 'ghost'

export type ButtonVariant = ButtonVariantName | 'solid'
