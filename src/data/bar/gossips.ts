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
import { balkanusse, bavardella, despoivrieu, filou, moranus, zemmerde } from './regulars'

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
  gossip('resale', [balkanusse], 'all'),
  gossip('rewards', [filou], 'all'),
  gossip('max-rarity', [moranus], 'all'),
  gossip('king-wins', [bavardella, balkanusse], 'all'),
  gossip('dojo', [filou], 'all'),
  gossip('voters', [balkanusse], 'all'),
  // Les mélanges secrets (data/combos), à mots à peine couverts.
  gossip('mix-cuck', [filou], 'all'),
  gossip('mix-philosophy', [balkanusse], 'all'),
  gossip('mix-fight', [zemmerde], 'all'),
  gossip('mix-pond', [bavardella], 'all'),
  gossip('mix-fairy', [moranus], 'all'),
  gossip('mix-night', [despoivrieu], 'all'),
  gossip('mix-molotov', [filou], 'all'),
  gossip('mix-crown', [zemmerde], 'all'),
  // Les énigmes des cocktails de l'Établi (data/workbench).
  gossip('craft-jaja', [balkanusse], 'all'),
  gossip('craft-grog', [moranus], 'all'),
  gossip('craft-diabolo', [despoivrieu], 'all'),
  gossip('craft-peche', [zemmerde], 'all'),
  gossip('craft-mush', [filou], 'all'),
  // One pair per village.
  gossip('gland-cameras', [zemmerde], ['village-veaux-du-gland']),
  gossip('gland-sign', [balkanusse], ['village-veaux-du-gland']),
  gossip('boule-pressure', [zemmerde], ['village-boule']),
  gossip('boule-name', [balkanusse], ['village-boule']),
  gossip('paume-trickle', [filou], ['village-paume']),
  gossip('paume-round', [balkanusse], ['village-paume']),
  gossip('fiente-seagulls', [despoivrieu], ['village-caca-boudin']),
  gossip('fiente-beach', [moranus], ['village-caca-boudin']),
  gossip('cassos-hlm', [bavardella], ['village-cassos-land']),
  gossip('cassos-grants', [balkanusse], ['village-cassos-land']),
  gossip('clito-wall', [despoivrieu], ['village-clitoland']),
  gossip('clito-side', [bavardella], ['village-clitoland']),
  gossip('giga-last', [balkanusse], ['village-giga-schlag']),
  gossip('giga-coin', [zemmerde], ['village-giga-schlag']),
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
