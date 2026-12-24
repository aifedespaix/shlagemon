import type { Item } from '~/type/item'
import type { SavageZone, VillageZone } from '~/type/zone'
import { defineStore } from 'pinia'
import { allItems } from '~/data/items'
import { zonesData } from '~/data/zones'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { isBallId } from '~/utils/ball'

/**
 * « Racheter des balls » : mène à la bonne boutique. Au-delà du niveau 150 il
 * n'y a que la Master Shlagéball, vendue dans la Boutique du laboratoire ; en
 * dessous, les balls se trouvent dans la boutique du village rattaché à la zone.
 * Voyage par le même chemin que les flèches de zone, puis ouvre la boutique
 * une fois arrivé (jamais avant la fin du trajet sur la carte).
 */
export const useBallShopStore = defineStore('ballShop', () => {
  const zone = useZoneStore()
  const panel = useMainPanelStore()
  const travel = useZoneTravelStore()
  const laboratory = useLaboratoryStore()
  const shortcut = useKingShortcutStore()
  const mobile = useMobileTabStore()
  const shopFilter = useShopFilterStore()
  const croa = useSpaceCroaStore()
  const dex = useShlagedexStore()
  const { accessibleZones } = useZoneAccess(toRef(dex, 'highestLevel'))

  /** Cible en attente de l'arrivée : village à boutique ou labo. */
  const target = ref<'village' | 'laboratory' | 'item' | null>(null)
  /** Demande d'ouverture de la modale Boutique du labo, consommée par le Hub. */
  const labStoreRequested = ref(false)

  function say(key: string) {
    toast.info(i18n.global.t(`stores.ballShop.${key}`), { category: 'system', level: 0 })
  }

  function shopVillageFor(zoneId: string): VillageZone | undefined {
    return zonesData.find((z): z is VillageZone =>
      z.type === 'village'
      && !z.requiresLaboratoryUnlock
      && (z.id === zoneId || z.attachedTo === zoneId)
      && Object.values(z.pois).some(p => p.type === 'shop'),
    )
  }

  /** Rayon à ouvrir pour un achat précis. */
  let wantedCategory: string = 'passif'

  /** Village accessible le plus proche (celui où l'on est en premier) qui vend cet objet. */
  function itemVillage(itemId: string): VillageZone | undefined {
    const here = zonesData.findIndex(z => z.id === zone.currentId)
    const distance = (v: VillageZone) => Math.abs(zonesData.findIndex(z => z.id === v.id) - here)
    // Le village où l'on se tient compte toujours, quoi que dise la progression.
    const open = zonesData.filter(z => z.id === zone.currentId || accessibleZones.value.some(a => a.id === z.id))
    return open
      .filter((z): z is VillageZone =>
        z.type === 'village'
        && Object.values(z.pois).some(p => p.type === 'shop' && p.items?.some(i => i.id === itemId)),
      )
      .sort((a, b) => distance(a) - distance(b))[0]
  }

  /** « Aller en acheter » : la boutique qui vend l'objet, même si c'est celle d'à côté. */
  function goToItemShop(itemId: string): boolean {
    const village = itemVillage(itemId)
    if (!village) {
      say('noShop')
      return false
    }
    if (zone.currentId !== village.id && !shortcut.goTo(village.id)) {
      say('blocked')
      return false
    }
    wantedCategory = (allItems as readonly Item[]).find(i => i.id === itemId)?.category ?? 'passif'
    mobile.set('game')
    target.value = 'item'
    if (!travel.active)
      nextTick(arrive)
    return true
  }

  function arrive() {
    const what = target.value
    target.value = null
    if (what === 'laboratory') {
      if (zone.currentId === 'laboratory')
        labStoreRequested.value = true
    }
    else if (what === 'village') {
      // La boutique s'ouvre directement sur l'onglet des balls.
      shopFilter.category = 'activable'
      panel.showShop()
    }
    else if (what === 'item') {
      shopFilter.category = wantedCategory as typeof shopFilter.category
      shopFilter.hideLower = false
      panel.showShop()
    }
  }

  watch(() => travel.active, (on) => {
    if (!on && target.value)
      nextTick(arrive)
  })

  /** Village accessible le plus avancé qui vend des balls : le plus grand choix. */
  const latestBallVillage = computed<VillageZone | undefined>(() =>
    accessibleZones.value
      .filter((z): z is VillageZone =>
        z.type === 'village'
        && Object.values(z.pois).some(p => p.type === 'shop' && p.items?.some(i => isBallId(i.id))),
      )
      .sort((a, b) => a.minLevel - b.minLevel)
      .at(-1),
  )

  /** « Plus une seule ball » : voyage à ce village puis ouvre sa boutique. */
  function goToLatestBallShop(): boolean {
    const village = latestBallVillage.value
    if (!village) {
      say('noShop')
      return false
    }
    if (shortcut.blocked || (zone.currentId !== village.id && !shortcut.goTo(village.id))) {
      say('blocked')
      return false
    }
    mobile.set('game')
    target.value = 'village'
    if (!travel.active)
      nextTick(arrive)
    return true
  }

  /** Va à la boutique qui vend les balls adaptées au niveau de référence du Croa. */
  function goToBallShop(): boolean {
    const wantsLab = croa.refLevel > 150
    if (wantsLab && !laboratory.isUnlocked) {
      say('labLocked')
      return false
    }
    const village = wantsLab
      ? undefined
      : shopVillageFor(zone.currentId)
    if (!wantsLab && !village) {
      say('noShop')
      return false
    }
    const destination = wantsLab ? 'laboratory' : village!.id
    if (zone.currentId !== destination && !shortcut.goTo(destination)) {
      say('blocked')
      return false
    }
    target.value = wantsLab ? 'laboratory' : 'village'
    if (!travel.active)
      nextTick(arrive)
    return true
  }

  /**
   * Va farmer des Schlags purs : l'anomalie touche toutes les zones sauvages, donc
   * on reste dans la zone sauvage actuelle, sinon on file à la dernière accessible.
   * Renvoie `true` si le joueur est (ou sera) en zone sauvage.
   */
  function goFarm(): boolean {
    if (zone.current.type === 'sauvage')
      return true
    const wild = accessibleZones.value.filter((z): z is SavageZone => z.type === 'sauvage')
    const last = wild[wild.length - 1]
    if (!last)
      return false
    if (!shortcut.goTo(last.id)) {
      say('blocked')
      return false
    }
    return true
  }

  return {
    target,
    labStoreRequested,
    goToBallShop,
    goToLatestBallShop,
    goToItemShop,
    itemVillage,
    latestBallVillage,
    goFarm,
  }
})
