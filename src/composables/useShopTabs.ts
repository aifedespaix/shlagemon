/**
 * Composable managing shop category tabs.
 *
 * It exposes the available categories, the active tab index and
 * a list of tab descriptors used by UiTabs.
 */
import { countLowerTiers, hideLowerTiers, matchesSearch, sortShopItems } from '~/utils/shopList'

/** Nombre d'articles à partir duquel la recherche et le tri apparaissent. */
export const SHOP_SEARCH_MIN_ITEMS = 10

export function useShopTabs() {
  const zone = useZoneStore()
  const filter = useShopFilterStore()
  const { t } = useI18n()

  const shopItems = computed(() => {
    if (zone.current.type !== 'village')
      return []
    return zone.current.pois.shop?.items || []
  })

  const searching = computed(() => filter.search.trim().length > 0)
  const showTools = computed(() => shopItems.value.length >= SHOP_SEARCH_MIN_ITEMS)
  const hiddenCount = computed(() => countLowerTiers(shopItems.value))

  /** Articles retenus : la recherche outrepasse le masquage des versions inférieures. */
  const poolItems = computed(() =>
    filter.hideLower && !searching.value
      ? hideLowerTiers(shopItems.value)
      : shopItems.value,
  )

  const categoryOptions = [
    {
      label: t('components.panel.Shop.category.battle'),
      value: 'battle',
      icon: 'i-carbon:crossroads',
    },
    {
      label: t('components.panel.Shop.category.active'),
      value: 'actif',
      icon: 'i-carbon-flash',
    },
    {
      label: t('components.panel.Shop.category.passive'),
      value: 'passif',
      icon: 'i-carbon-timer',
    },
    {
      label: t('components.panel.Shop.category.utility'),
      value: 'utilitaire',
      icon: 'i-carbon-tool-box',
    },
    {
      label: t('components.panel.Shop.category.activable'),
      value: 'activable',
      icon: 'i-carbon-fire',
    },
  ] as const

  const availableCategories = computed(() =>
    categoryOptions
      .filter(opt => poolItems.value.some(i => i.category === opt.value))
      .map(opt => ({
        label: { text: opt.label, icon: opt.icon },
        value: opt.value,
      })),
  )

  const activeTab = ref(0)
  const categories = computed(() => availableCategories.value)

  watch(() => filter.category, (val) => {
    const idx = categories.value.findIndex(c => c.value === val)
    if (idx !== -1 && idx !== activeTab.value)
      activeTab.value = idx
  }, { immediate: true })

  watch(activeTab, (val) => {
    const cat = categories.value[val]?.value
    if (cat && cat !== filter.category)
      filter.category = cat
  })

  watch(availableCategories, (cats) => {
    if (!cats.length)
      filter.category = 'all'
    else if (!cats.some(c => c.value === filter.category))
      filter.category = cats[0].value
  }, { immediate: true })

  const nameOf = (item: { name: string }) => t(item.name)

  const visibleItems = computed(() => {
    let list = poolItems.value.slice()
    if (searching.value) {
      list = list.filter(item => matchesSearch(item, filter.search, nameOf))
    }
    else {
      const cat = categories.value[activeTab.value]?.value
      if (cat)
        list = list.filter(item => item.category === cat)
    }
    return sortShopItems(list, filter.sort, nameOf)
  })

  const filteredShopItems = computed(() => sortShopItems(shopItems.value, 'logical', nameOf))

  return {
    searching,
    showTools,
    hiddenCount,
    filter,
    activeTab,
    availableCategories,
    visibleItems,
    filteredShopItems,
  }
}
