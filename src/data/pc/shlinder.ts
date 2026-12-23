import type { BarContext } from '~/type/bar'
import type { Character } from '~/type/character'
import type { ShlagemonType } from '~/type/shlagemonType'
import type { SavageZoneId } from '~/type/zone'
import { balkanusse, bavardella, despoivrieu, filou, moranus, volore, zemmerde } from '~/data/bar/regulars'
import { aliceCordonbleu } from '~/data/characters/alice-cordonbleu'
import { androuTarte } from '~/data/characters/androu-tarte'
import { bouba } from '~/data/characters/bouba'
import { charlesManoir } from '~/data/characters/charles-manoir'
import { donaldTrompe } from '~/data/characters/donald-trompe'
import { elisabethBorgne } from '~/data/characters/elisabeth-borgne'
import { elizabethHomeless } from '~/data/characters/elizabeth-homeless'
import { etronMuscle } from '~/data/characters/etron-muscle'
import { jkRalwing } from '~/data/characters/jk-ralwing'
import { labbeBiere } from '~/data/characters/labbe-biere'
import { marcon } from '~/data/characters/marcon'
import { marineLahaine } from '~/data/characters/marine-lahaine'
import { pascalProute } from '~/data/characters/pascal-proute'
import { siphanus } from '~/data/characters/siphanus'
import { thaisDescufion } from '~/data/characters/thais-descufion'
import { vladimirPutain } from '~/data/characters/vladimir-putain'
import * as types from '~/data/shlagemons-type'

/**
 * Shlinder, the dating app of the cybercafé computers. Adults of the game
 * only: the childlike characters have no profile, and the ones convicted or
 * widely accused of sexual abuse only show as a suspended account or not at all.
 */
export interface ShlinderProfile {
  readonly character: Character
  readonly age: number
  /** « Types » of the profile, borrowed from the Shlagémons. */
  readonly types: readonly ShlagemonType[]
  /** Whether the profile can be drawn yet. */
  readonly isUnlocked: (ctx: BarContext) => boolean
  /** Only matches a player who drank at the counter. */
  readonly drunkOnly?: boolean
}

const always = (): boolean => true
const beaten = (zoneId: SavageZoneId) => (ctx: BarContext) => ctx.isKingDefeated(zoneId)

/** Profiles in the order they are offered. */
export const shlinderProfiles: readonly ShlinderProfile[] = [
  {
    character: balkanusse,
    age: 76,
    types: [types.poison, types.metal],
    isUnlocked: always,
  },
  {
    character: bavardella,
    age: 31,
    types: [types.vol, types.normal],
    isUnlocked: always,
  },
  {
    character: moranus,
    age: 63,
    types: [types.normal, types.feu],
    isUnlocked: always,
  },
  {
    character: zemmerde,
    age: 68,
    types: [types.darksasuke, types.spectre],
    isUnlocked: always,
  },
  {
    character: filou,
    age: 72,
    types: [types.metal, types.normal],
    isUnlocked: always,
  },
  {
    character: pascalProute,
    age: 62,
    types: [types.vol, types.poison],
    isUnlocked: beaten('plaine-kekette'),
  },
  {
    character: androuTarte,
    age: 40,
    types: [types.combat, types.poison],
    isUnlocked: beaten('bois-de-bouffon'),
  },
  {
    character: marineLahaine,
    age: 58,
    types: [types.glace, types.darksasuke],
    isUnlocked: beaten('ravin-fesse-molle'),
  },
  {
    character: marcon,
    age: 49,
    types: [types.psy, types.metal],
    isUnlocked: beaten('precipice-nanard'),
  },
  {
    character: siphanus,
    age: 34,
    types: [types.electrique, types.normal],
    isUnlocked: beaten('marais-moudugenou'),
  },
  {
    character: charlesManoir,
    age: 92,
    types: [types.spectre, types.psy],
    isUnlocked: beaten('forteresse-petmoalfiak'),
  },
  {
    character: aliceCordonbleu,
    age: 28,
    types: [types.feu, types.glace],
    isUnlocked: beaten('route-du-nawak'),
  },
  {
    character: jkRalwing,
    age: 61,
    types: [types.psy, types.dragon],
    isUnlocked: beaten('vallee-des-chieurs'),
  },
  {
    character: donaldTrompe,
    age: 80,
    types: [types.feu, types.sol],
    isUnlocked: beaten('trou-du-bide'),
  },
  {
    character: thaisDescufion,
    age: 27,
    types: [types.fee, types.poison],
    isUnlocked: beaten('route-so-dom'),
  },
  {
    character: vladimirPutain,
    age: 74,
    types: [types.glace, types.combat],
    isUnlocked: beaten('lac-aux-relous'),
  },
  {
    character: elizabethHomeless,
    age: 42,
    types: [types.electrique, types.spectre],
    isUnlocked: beaten('canyon-a-la-derp'),
  },
  {
    character: etronMuscle,
    age: 55,
    types: [types.metal, types.vol],
    drunkOnly: true,
    isUnlocked: beaten('mont-kouillasse'),
  },
  {
    character: elisabethBorgne,
    age: 65,
    types: [types.roche, types.glace],
    isUnlocked: beaten('paturage-crado'),
  },
  {
    character: bouba,
    age: 50,
    types: [types.combat, types.feu],
    isUnlocked: beaten('cratere-des-legends'),
  },
  {
    character: volore,
    age: 74,
    types: [types.eau, types.metal],
    isUnlocked: ctx => ctx.highestLevel >= 80,
  },
]

/** Accounts the moderation closed: shown once in the deck, they cannot be liked. */
export const shlinderBanned: readonly Character[] = [labbeBiere, despoivrieu]
