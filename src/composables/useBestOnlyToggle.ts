/** Segment « La crème de la crasse », commun à l'inventaire et aux choix d'objet. */
export function useBestOnlyToggle(shown: () => number) {
  const filter = useInventoryFilterStore()
  const { t } = useI18n()
  return computed(() => ({
    key: 'best',
    icon: 'i-mdi:crown',
    label: t('components.panel.Inventory.bestOnly'),
    hint: t('components.panel.Inventory.bestOnlyHint'),
    count: shown(),
    active: filter.bestOnly,
  }))
}
