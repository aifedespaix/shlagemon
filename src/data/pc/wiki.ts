import type { Character } from '~/type/character'
import type { PcArticle, PcArticleId } from '~/type/pc'
import { balkanaille, bavardella, despoivrieu, filou, moranus, zemmerde } from '~/data/bar/regulars'
import { etronMuscle } from '~/data/characters/etron-muscle'
import { pascalProute } from '~/data/characters/pascal-proute'
import { FIGHTS_BEFORE_KING } from '~/stores/zoneProgress'
import { DRINK_DURATION_MS, MAX_DRUNK_LEVEL } from '~/utils/barRound'
import { BREEDING_DURATION_MS, breedingCost } from '~/utils/breeding'
import { BALL_TIER_1_MAX_LEVEL, BALL_TIER_2_MAX_LEVEL } from '~/utils/capture'
import { ETRC_FEE } from '~/utils/etronCoin'
import { MINES_REWARD_ROUNDS } from '~/utils/minesweeper'
import { KING_RARITY_GAP } from '~/utils/trainerRoster'

const KEY_ROOT = 'data.pc.wiki'

/** An article whose texts live under `data.pc.wiki.<id>`. */
function article(
  id: PcArticleId,
  disputedBy: Character,
  paragraphs: number,
  params?: PcArticle['params'],
): PcArticle {
  const base = `${KEY_ROOT}.${id}`
  return {
    id,
    title: `${base}.title`,
    disputedBy,
    banner: `${base}.banner`,
    paragraphs: Array.from({ length: paragraphs }, (_, i) => `${base}.p${i + 1}`),
    ...(params
      ? { params }
      : {}),
  }
}

/**
 * Articles of the Shlagipédia: the hidden rules of the game, checked against
 * the code, each disputed by the character it upsets most.
 */
export const pcArticles: readonly PcArticle[] = [
  article('capture', despoivrieu, 4, {
    shlageballMax: BALL_TIER_1_MAX_LEVEL,
    superMax: BALL_TIER_2_MAX_LEVEL,
  }),
  article('rarity', zemmerde, 4),
  article('kings', pascalProute, 3, {
    fights: FIGHTS_BEFORE_KING,
    gap: KING_RARITY_GAP,
  }),
  article('multiExp', filou, 3),
  article('dex', moranus, 3),
  article('battle', bavardella, 3),
  article('breeding', filou, 3, {
    minutes: BREEDING_DURATION_MS / 60_000,
    cost1: breedingCost(1),
    cost50: breedingCost(50),
    cost100: breedingCost(100),
  }),
  article('cybercafe', balkanaille, 3, {
    minutes: DRINK_DURATION_MS / 60_000,
    levels: MAX_DRUNK_LEVEL,
    easy: MINES_REWARD_ROUNDS.easy,
    hard: MINES_REWARD_ROUNDS.hard,
  }),
  article('etron', etronMuscle, 3, {
    fee: Math.round(ETRC_FEE * 100),
  }),
]

/** An article by id. */
export function pcArticle(id: PcArticleId): PcArticle {
  return pcArticles.find(a => a.id === id)!
}
