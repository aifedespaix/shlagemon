import type { Item } from '~/type/item'

/**
 * Croa de l'espace : objet unique des paliers de Résistance. Porté par le
 * Shlagémon actif, il laisse les ennemis choisis à 1 PV et lance seul les
 * balles du sac jusqu'à la capture (voir stores/spaceCroa.ts pour les filtres).
 */
export const spaceCroa: Item = {
  id: 'space-croa',
  name: 'data.items.wearables.spaceCroa.name',
  description: 'data.items.wearables.spaceCroa.description',
  details: 'data.items.wearables.spaceCroa.details',
  category: 'utilitaire',
  icon: 'i-game-icons:galaxy',
  iconClass: 'text-violet-500 dark:text-violet-400',
  unique: true,
  wearable: true,
}
