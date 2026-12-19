import type { Item } from '~/type/item'

/**
 * Ceinture de capture : objet unique vendu au magasin Full Schlag Pur du
 * laboratoire. Équipée sur le Shlagémon actif, elle ajoute des points de
 * chance à la Master Shlagéball ; son niveau (stores/resistance.ts) s'améliore
 * avec des Schlags purs.
 */
export const captureBelt: Item = {
  id: 'capture-belt',
  name: 'data.items.wearables.captureBelt.name',
  description: 'data.items.wearables.captureBelt.description',
  details: 'data.items.wearables.captureBelt.details',
  price: 150,
  currency: 'shlagpur',
  category: 'utilitaire',
  icon: 'i-game-icons:belt-buckles',
  iconClass: 'text-fuchsia-600 dark:text-fuchsia-400',
  unique: true,
  wearable: true,
}
