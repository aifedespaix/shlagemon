/**
 * Il manque des potions : le gros bouton de l'Établi emmène à la boutique qui en
 * vend, plutôt que de rester grisé.
 */
export function useBuyPotion(item: () => string | undefined) {
  const shop = useBallShopStore()
  const zone = useZoneStore()
  const travel = useKingShortcutStore()
  /** Faux si aucune boutique atteignable n'en vend, ou si l'on ne peut pas voyager. */
  const canBuy = computed(() => {
    const id = item()
    const village = id
      ? shop.itemVillage(id)
      : undefined
    return !!village && (village.id === zone.currentId || !travel.blocked)
  })
  function buy() {
    const id = item()
    if (id)
      shop.goToItemShop(id)
  }
  return { canBuy, buy }
}
