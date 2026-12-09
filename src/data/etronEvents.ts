/**
 * Market events of the Étron Coin. Each one pushes the price up or down for a
 * known time, so a careful player can read the news and bet on it. The texts
 * live under `data.etronEvents.<id>`.
 */

/** Strength of an event: 1 small, 2 medium, 3 big. */
export type EtronTier = 1 | 2 | 3

export interface EtronEventDef {
  readonly id: string
  /** 1 pushes the price up, -1 down. */
  readonly sign: 1 | -1
  readonly tier: EtronTier
}

type Row = readonly [id: string, sign: 1 | -1, tier: EtronTier]

const ROWS: readonly Row[] = [
  ['tshirt', 1, 1],
  ['influencer', 1, 1],
  ['wifi-free', 1, 1],
  ['miner-block', 1, 1],
  ['viral-post', 1, 1],
  ['poison-fashion', 1, 1],
  ['burp-festival', 1, 1],
  ['crowd', 1, 1],
  ['never-sell', 1, 1],
  ['pigeons', 1, 1],
  ['childish-update', 1, 1],
  ['merger-rumor', 1, 2],
  ['deadlift', 1, 2],
  ['champion-holds', 1, 2],
  ['paper-shortage', 1, 2],
  ['burn', 1, 2],
  ['marsh-bank', 1, 2],
  ['book', 1, 2],
  ['audit-ok', 1, 2],
  ['halving', 1, 2],
  ['king-tax', 1, 3],
  ['trash-corp', 1, 3],
  ['village-money', 1, 3],
  ['anonymous-fund', 1, 3],
  ['vip-shop', 1, 3],
  ['lost-wallet', -1, 1],
  ['fans-insult', -1, 1],
  ['wifi-shortage', -1, 1],
  ['fees-up', -1, 1],
  ['retreat', -1, 1],
  ['blackout', -1, 1],
  ['bad-review', -1, 1],
  ['talk-cancelled', -1, 1],
  ['paper-back', -1, 1],
  ['wifi-promo-end', -1, 1],
  ['caught-selling', -1, 2],
  ['protocol-bug', -1, 2],
  ['bar-police', -1, 2],
  ['pyramid', -1, 2],
  ['shlagcoin-dog', -1, 2],
  ['leak', -1, 2],
  ['miner-dump', -1, 2],
  ['founders-fight', -1, 2],
  ['manure-storm', -1, 2],
  ['rug-rumor', -1, 3],
  ['whale-sells', -1, 3],
  ['hacker', -1, 3],
  ['king-ban', -1, 3],
  ['mint-million', -1, 3],
  ['audit-hole', -1, 3],
]

export const ETRON_EVENTS: readonly EtronEventDef[] = ROWS.map(([id, sign, tier]) => ({ id, sign, tier }))

/** i18n key of a market event's text. */
export function etronEventKey(id: string): string {
  return `data.etronEvents.${id}`
}
