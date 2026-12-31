/**
 * Cosmétiques gagnés dans les boîtes (cadeaux légendaires) : dos de la carte
 * Shlagémon et déco de la chambre. Aucun bonus de jeu.
 */
export interface Cosmetic {
  id: string
  kind: 'cardBack' | 'room'
  icon: string
  /** Seulement une fois l'anomalie ouverte. */
  anomaly?: boolean
}

function back(id: string, anomaly?: boolean): Cosmetic {
  return {
    id: `back-${id}`,
    kind: 'cardBack',
    icon: 'i-mdi:cards-playing',
    anomaly,
  }
}

function room(id: string, icon: string): Cosmetic {
  // La chambre est au QG du Village F : rien à gagner pour elle avant.
  return {
    id,
    kind: 'room',
    icon,
    anomaly: true,
  }
}

// @unocss-include
export const cosmetics: readonly Cosmetic[] = [
  back('or'),
  back('fluo'),
  back('carrelage'),
  back('tapis'),
  back('anomalie', true),
  room('wall-lingots', 'i-mdi:gold'),
  room('frame-neon', 'i-mdi:image-frame'),
  room('decor-lavalamp', 'i-mdi:lava-lamp'),
  room('decor-slot', 'i-mdi:slot-machine'),
  room('decor-jacuzzi', 'i-mdi:hot-tub'),
]

/** Dos de carte d'origine, toujours disponible. */
export const DEFAULT_CARD_BACK = 'meute'

export const cardBackIds: readonly string[] = [
  DEFAULT_CARD_BACK,
  ...cosmetics.filter(c => c.kind === 'cardBack').map(c => c.id.slice('back-'.length)),
]
