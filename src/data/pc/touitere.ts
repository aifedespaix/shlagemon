import type { BarContext } from '~/type/bar'
import type { Character } from '~/type/character'
import type { PcPost, PcTrend } from '~/type/pc'
import type { SavageZoneId } from '~/type/zone'
import { balkanusse, bavardella, despoivrieu, moranus, volore, zemmerde } from '~/data/bar/regulars'
import { aliceCordonbleu } from '~/data/characters/alice-cordonbleu'
import { androuTarte } from '~/data/characters/androu-tarte'
import { bouba } from '~/data/characters/bouba'
import { charlesManoir } from '~/data/characters/charles-manoir'
import { donaldTrompe } from '~/data/characters/donald-trompe'
import { elisabethBorgne } from '~/data/characters/elisabeth-borgne'
import { etronMuscle } from '~/data/characters/etron-muscle'
import { jkRalwing } from '~/data/characters/jk-ralwing'
import { marcon } from '~/data/characters/marcon'
import { marineLahaine } from '~/data/characters/marine-lahaine'
import { norman } from '~/data/characters/norman'
import { pascalProute } from '~/data/characters/pascal-proute'
import { siphanus } from '~/data/characters/siphanus'
import { thaisDescufion } from '~/data/characters/thais-descufion'
import { vladimirPutain } from '~/data/characters/vladimir-putain'
import { BALL_TIER_1_MAX_LEVEL, BALL_TIER_2_MAX_LEVEL } from '~/utils/capture'

const KEY_ROOT = 'data.pc.touitere'

/** A post whose text lives under `data.pc.touitere.posts.<id>`. */
function post(
  id: string,
  author: Character,
  handle: string,
  likes: number,
  reposts: number,
  isUnlocked: (ctx: BarContext) => boolean,
): PcPost {
  return {
    id,
    author,
    handle,
    text: `${KEY_ROOT}.posts.${id}`,
    likes,
    reposts,
    isUnlocked,
  }
}

/** A king's post, published once the player has beaten them. */
function kingPost(zoneId: SavageZoneId, author: Character, handle: string, likes: number, reposts: number): PcPost {
  return post(`king-${zoneId}`, author, handle, likes, reposts, ctx => ctx.isKingDefeated(zoneId))
}

/** Every post of the X network, in no particular order: the feed sorts them by date. */
export const pcPosts: readonly PcPost[] = [
  kingPost('plaine-kekette', pascalProute, 'PascalProute_HDP', 12_400, 3_100),
  kingPost('bois-de-bouffon', androuTarte, 'TopG_Tarte', 48_000, 9_900),
  kingPost('chemin-du-slip', norman, 'NormanOfficiel', 36_000, 1_800),
  kingPost('forteresse-petmoalfiak', charlesManoir, 'LaGrandeFamille', 140, 12),
  kingPost('ravin-fesse-molle', marineLahaine, 'MLahaine', 21_000, 7_400),
  kingPost('precipice-nanard', marcon, 'EMarcon', 8_700, 15_200),
  kingPost('marais-moudugenou', siphanus, 'SiphanusEXCLU', 3_200, 140),
  kingPost('route-du-nawak', aliceCordonbleu, 'Cordonbleu_Nemesis', 6_100, 2_300),
  kingPost('vallee-des-chieurs', jkRalwing, 'jk_ralwing', 140_000, 61_000),
  kingPost('trou-du-bide', donaldTrompe, 'realDonaldTrompe', 980_000, 410_000),
  kingPost('route-so-dom', thaisDescufion, 'Thais_Feminite', 17_000, 4_400),
  kingPost('lac-aux-relous', vladimirPutain, 'Kremlin_Officiel', 0, 1_000_000),
  kingPost('mont-kouillasse', etronMuscle, 'etronmuscle', 2_400_000, 690_000),
  kingPost('paturage-crado', elisabethBorgne, 'E_Borgne', 49, 3),
  kingPost('cratere-des-legends', bouba, 'LeDuc_92i', 77_000, 12_000),
  post('balkanusse-hiring', balkanusse, 'CyberBalkanusse', 320, 12, ctx => ctx.highestLevel >= 15),
  post('bavardella-announce', bavardella, 'J_Bavardella', 210_000, 18_000, ctx => ctx.highestLevel >= 10),
  post('moranus-water', moranus, 'nadine__moranus', 41_000, 900, ctx => ctx.highestLevel >= 25),
  post('zemmerde-book', zemmerde, 'ZemmerdeOfficiel', 9_800, 2_100, ctx => ctx.highestLevel >= 35),
  post('volore-presse', volore, 'VolloreOfficiel', 5_100, 1_900, ctx => ctx.highestLevel >= 80),
  post('despoivrieu-moscow', despoivrieu, 'GerardDespoivrieu', 1_200, 300, ctx => ctx.highestLevel >= 50),
]

/** Ball caps quoted by the trends. */
export const TOUITERE_PARAMS = {
  shlageballMax: BALL_TIER_1_MAX_LEVEL,
  superMax: BALL_TIER_2_MAX_LEVEL,
} as const

/** Wild levels around a ball cap, when the player needs the next ball. */
function nearBallCap(ctx: BarContext): boolean {
  return [BALL_TIER_1_MAX_LEVEL, BALL_TIER_2_MAX_LEVEL]
    .some(cap => ctx.highestWildLevel > cap - 5 && ctx.highestWildLevel <= cap + 10)
}

/** A trend whose line lives under `data.pc.touitere.trends.<id>`. */
function trend(id: string, tag: string, article: PcTrend['article'], isActive: PcTrend['isActive']): PcTrend {
  return {
    id,
    tag,
    hint: `${KEY_ROOT}.trends.${id}`,
    article,
    isActive,
  }
}

/**
 * Trends of the X network, the most useful first: each is a hint about the
 * player's progress and opens the Shlagipédia article that explains it.
 */
export const pcTrends: readonly PcTrend[] = [
  trend('capture', 'CaptureÀPVPleins', 'capture', ctx => ctx.highestLevel < 15),
  trend('balls', 'MurDuNiveau', 'capture', nearBallCap),
  trend('recapture', 'GrandRemplacement', 'rarity', ctx => ctx.pendingKing),
  trend('multiExp', 'Assistanat', 'multiExp', ctx => !ctx.multiExpUnlocked && ctx.highestLevel >= 30),
  trend('dex', 'ShlagédexDeSouche', 'dex', ctx => ctx.reachableDexPercent < 70),
  trend('breeding', 'Natalité', 'breeding', ctx => ctx.highestLevel >= 60),
  trend('music', 'MusiqueOuPas', 'battle', () => true),
  trend('etron', 'ÉtronCoin', 'etron', () => true),
  trend('cybercafe', 'TournéeGénérale', 'cybercafe', () => true),
]

/** Trends shown in the sidebar. */
export const TOUITERE_TRENDS_SHOWN = 4
