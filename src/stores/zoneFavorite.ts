import type { DexShlagemon } from '~/type/shlagemon'
import type { ZoneId } from '~/type/zone'
import { defineStore } from 'pinia'

/**
 * Shlagémon de prédilection par zone.
 *
 * Par défaut le principal reste celui du joueur. Si une zone a un Shlagémon de
 * prédilection, il devient le principal en y entrant (sans demande de
 * confirmation : le joueur l'a choisi). On garde alors le principal d'origine
 * (`originId`) ; en sortant vers une zone sans prédilection, une modale propose de
 * le reprendre ou de garder celui qui a été imposé.
 */
export const useZoneFavoriteStore = defineStore('zoneFavorite', () => {
  const dex = useShlagedexStore()
  const zone = useZoneStore()
  const fatigue = useFatigueStore()

  /** Zone → id du Shlagémon de prédilection. */
  const favorites = ref<Record<string, string>>({})
  /** Principal du joueur avant qu'une prédilection ne le remplace. */
  const originId = ref<string | null>(null)
  /** Id du principal que nous avons imposé, pour reconnaître un changement du joueur. */
  const forcedId = ref<string | null>(null)
  /** Choix à faire en quittant la zone : reprendre l'origine ou garder l'imposé. */
  const leave = ref<{ origin: DexShlagemon, current: DexShlagemon } | null>(null)

  function find(id: string | null | undefined): DexShlagemon | undefined {
    return id
      ? dex.shlagemons.find(m => m.id === id)
      : undefined
  }

  /** Zones sauvages et laboratoire (légendaires) : les villages n'ont pas de combat. */
  function supportsFavorite(zoneId: ZoneId): boolean {
    const z = zone.zones.find(x => x.id === zoneId)
    return !!z && (z.type === 'sauvage' || z.id === 'laboratory')
  }

  function favoriteOf(zoneId: ZoneId): DexShlagemon | undefined {
    return supportsFavorite(zoneId)
      ? find(favorites.value[zoneId])
      : undefined
  }

  function set(zoneId: ZoneId, mon: DexShlagemon | null) {
    if (mon) {
      favorites.value = { ...favorites.value, [zoneId]: mon.id }
    }
    else {
      const { [zoneId]: _removed, ...rest } = favorites.value
      favorites.value = rest
    }
    // Choisi pour la zone où l'on se trouve : il prend la main tout de suite.
    if (zone.currentId === zoneId)
      applyFor(zoneId)
  }

  /** Utilisable maintenant : ni occupé, ni épuisé. */
  function usable(mon: DexShlagemon): boolean {
    return !mon.busy && !fatigue.exhausted(mon)
  }

  function applyFor(zoneId: ZoneId): boolean {
    const fav = favoriteOf(zoneId)
    const active = dex.activeShlagemon
    if (!fav || !usable(fav) || active?.id === fav.id)
      return false
    const before = active?.id ?? null
    dex.setActiveShlagemon(fav)
    if (dex.activeShlagemon?.id !== fav.id)
      return false
    if (!originId.value)
      originId.value = before
    forcedId.value = fav.id
    return true
  }

  function onZoneChange(next: ZoneId) {
    leave.value = null
    if (favoriteOf(next)) {
      applyFor(next)
      return
    }
    const origin = find(originId.value)
    const current = dex.activeShlagemon
    originId.value = null
    forcedId.value = null
    if (origin && current && origin.id !== current.id)
      leave.value = { origin, current }
  }

  function resolve(restore: boolean) {
    const pending = leave.value
    leave.value = null
    if (restore && pending && usable(pending.origin))
      dex.setActiveShlagemon(pending.origin)
  }

  watch(() => zone.currentId, (next, prev) => {
    if (prev && next !== prev)
      onZoneChange(next)
  }, { flush: 'sync' })

  // Le joueur change lui-même de principal : on n'écrase plus rien à la sortie.
  watch(() => dex.activeShlagemon?.id, (id) => {
    if (originId.value && id !== forcedId.value) {
      originId.value = null
      forcedId.value = null
    }
  })

  return {
    favorites,
    originId,
    forcedId,
    leave,
    favoriteOf,
    supportsFavorite,
    set,
    resolve,
  }
}, {
  persist: {
    pick: ['favorites', 'originId', 'forcedId'],
  },
})
