import type { SavageZoneId, Zone } from '~/type'
import { VILLAGE_OFFSET } from '~/constants/zone'
import {
  attackPotion,
  capturePotion,
  defensePotion,
  potion,
  vitalityPotion,
  xpPotion,
} from '~/data/items'
import { shlageball } from '~/data/items/shlageball'
import { move } from '~/utils/position'
import { savage05 } from '../savages/05-bois-de-bouffon'

export const village10: Zone = {
  id: 'village-veaux-du-gland',
  name: 'data.zones.villages.village10.name',
  type: 'village',
  villageType: 'basic',
  position: move.top(savage05.position, VILLAGE_OFFSET),
  map: {
    center: { lat: -128.3159249148255, lng: 127.4328236465197 },
    min: { lat: -68.58182967755516, lng: 12.569215081433299 },
    max: { lat: -223.8693257092728, lng: 230.550003014107 },
  },
  attachedTo: savage05.id as SavageZoneId,
  minLevel: 10,
  pois: {
    emmosuce: {
      id: 'emmosuce',
      type: 'emmosuce',
      label: 'Émmosüce',
      position: { lat: -170, lng: 100 },
    },
    restHome: {
      id: 'restHome',
      type: 'restHome',
      label: 'Au Veau Couché',
      position: { lat: -150, lng: 175 },
    },
    shop: {
      id: 'shop',
      type: 'shop',
      label: 'Shop du Village',
      position: { lat: -146.07951922399792, lng: 120.74474410140175 },
      items: [
        potion,
        defensePotion,
        attackPotion,
        vitalityPotion,
        xpPotion,
        capturePotion,
        shlageball,
      ],
    },
    workbench: {
      id: 'workbench',
      type: 'workbench',
      label: 'L\'Établi d\'Elizabeth',
      position: { lat: -180, lng: 150 },
    },
    bar: {
      id: 'bar',
      type: 'bar',
      label: 'Cybercafé',
      position: { lat: -122, lng: 152 },
    },
  },
}
