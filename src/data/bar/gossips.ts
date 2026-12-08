import type { BarGossip } from '~/type/bar'
import type { Character } from '~/type/character'
import type { SavageZoneId, VillageZoneId } from '~/type/zone'
import { aliceCordonbleu } from '~/data/characters/alice-cordonbleu'
import { donaldTrompe } from '~/data/characters/donald-trompe'
import { elisabethBorgne } from '~/data/characters/elisabeth-borgne'
import { etronMuscle } from '~/data/characters/etron-muscle'
import { jkRalwing } from '~/data/characters/jk-ralwing'
import { marcon } from '~/data/characters/marcon'
import { marineLahaine } from '~/data/characters/marine-lahaine'
import { thaisDescufion } from '~/data/characters/thais-descufion'
import { vladimirPutain } from '~/data/characters/vladimir-putain'
import { barVillageOfKing } from './patrons'
import { gege, jeanMi, josiane, kevin, mireille, raymond } from './regulars'

const KEY_ROOT = 'data.bar.gossips'

/** A gossip whose lines are `line1`…`lineN`, said by the given speakers. */
function gossip(
  id: string,
  speakers: readonly Character[],
  villages: readonly VillageZoneId[] | 'all',
  kingZone?: SavageZoneId,
): BarGossip {
  return {
    id,
    villages,
    ...(kingZone
      ? { kingZone }
      : {}),
    lines: speakers.map((speaker, index) => ({
      text: `${KEY_ROOT}.${id}.line${index + 1}`,
      speaker,
    })),
  }
}

/** Gossip of a beaten king, told in the bar where they drink. */
function kingGossip(id: string, zoneId: SavageZoneId, speakers: readonly Character[]): BarGossip {
  const village = barVillageOfKing(zoneId)
  return gossip(id, speakers, village
    ? [village]
    : [], zoneId)
}

/** Every gossip of every bar. */
export const barGossips: readonly BarGossip[] = [
  // Heard in every bar: half jokes, half hidden mechanics.
  gossip('resale', [gege], 'all'),
  gossip('rewards', [raymond], 'all'),
  gossip('max-rarity', [mireille], 'all'),
  gossip('king-wins', [kevin, josiane], 'all'),
  gossip('dojo', [jeanMi], 'all'),
  gossip('voters', [josiane], 'all'),
  // One pair per village.
  gossip('gland-cameras', [gege], ['village-veaux-du-gland']),
  gossip('gland-sign', [josiane], ['village-veaux-du-gland']),
  gossip('boule-pressure', [kevin], ['village-boule']),
  gossip('boule-name', [josiane], ['village-boule']),
  gossip('paume-trickle', [jeanMi], ['village-paume']),
  gossip('paume-round', [josiane], ['village-paume']),
  gossip('fiente-seagulls', [raymond], ['village-caca-boudin']),
  gossip('fiente-beach', [gege], ['village-caca-boudin']),
  gossip('cassos-mother', [jeanMi], ['village-cassos-land']),
  gossip('cassos-grants', [josiane], ['village-cassos-land']),
  gossip('clito-wall', [gege], ['village-clitoland']),
  gossip('clito-side', [kevin], ['village-clitoland']),
  gossip('giga-last', [josiane], ['village-giga-schlag']),
  gossip('giga-coin', [mireille], ['village-giga-schlag']),
  // Beaten kings.
  kingGossip('lahaine-jukebox', 'ravin-fesse-molle', [marineLahaine]),
  kingGossip('marcon-debate', 'precipice-nanard', [marcon]),
  kingGossip('cordonbleu-march', 'route-du-nawak', [aliceCordonbleu]),
  kingGossip('ralwing-book', 'vallee-des-chieurs', [jkRalwing]),
  kingGossip('trompe-darts', 'trou-du-bide', [donaldTrompe]),
  kingGossip('putain-balcony', 'lac-aux-relous', [vladimirPutain]),
  kingGossip('descufion-subscription', 'route-so-dom', [thaisDescufion]),
  kingGossip('muscle-rocket', 'mont-kouillasse', [etronMuscle]),
  kingGossip('borgne-closing', 'paturage-crado', [elisabethBorgne]),
]
