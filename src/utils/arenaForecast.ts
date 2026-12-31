import type { DuelSide } from '~/utils/battleDifficulty'
import { duelHits, estimateDifficulty } from '~/utils/battleDifficulty'

/** Pronostic d'un duel d'arène (combat automatique, sans clic). */
export type Verdict = 'win' | 'close' | 'lose'

export interface Forecast {
  verdict: Verdict
  /** Marge brute : > 1, ton Shlagémon abat l'adversaire avant de tomber. */
  margin: number
  /** Part de ta barre dans le rapport de force, de 0 à 100. */
  share: number
  /** Secondes pour mettre l'adversaire K.O. */
  secondsToWin: number
  /** Secondes avant que ton Shlagémon tombe. */
  secondsToLose: number
}

export interface ForecastInput {
  ally: DuelSide & { hp: number }
  foe: DuelSide & {
    hp: number
    /** Potions de soin de l'adversaire et PV rendus par chacune, en %. */
    heals?: number
    healPercent?: number
  }
  globalBonus: number
  musicBonus: number
  tempo: number
  tickMs: number
}

/** Au-dessus : victoire probable. En dessous de `LOSE_MARGIN` : défaite probable. */
const WIN_MARGIN = 1.2
const LOSE_MARGIN = 0.85

export function forecastDuel(input: ForecastInput): Forecast {
  const { ally, foe } = input
  const { playerHit, enemyHit } = duelHits({
    player: ally,
    enemy: foe,
    globalBonus: input.globalBonus,
    musicBonus: input.musicBonus,
    tempo: input.tempo,
  })
  // Ses potions de soin reviennent à des PV en plus.
  const foeHp = foe.hp * (1 + (foe.heals ?? 0) * (foe.healPercent ?? 0) / 100)
  const { margin, secondsToWin, secondsToLose } = estimateDifficulty({
    playerHit,
    enemyHit,
    playerHp: ally.hp,
    playerMaxHp: ally.hp,
    enemyHp: foeHp,
    tickMs: input.tickMs,
  })
  return {
    verdict: margin >= WIN_MARGIN
      ? 'win'
      : margin >= LOSE_MARGIN
        ? 'close'
        : 'lose',
    margin,
    share: Number.isFinite(margin)
      ? Math.round(margin / (1 + margin) * 100)
      : 100,
    secondsToWin,
    secondsToLose,
  }
}
