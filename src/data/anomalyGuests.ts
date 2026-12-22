import { allShlagemons } from '~/data/shlagemons'
import { zonesData } from '~/data/zones'
import { buildZoneGuests } from '~/utils/anomalyGuests'

/** Espèces invitées de chaque zone sauvage pendant l'anomalie. */
export const zoneGuests = buildZoneGuests(zonesData, allShlagemons)
