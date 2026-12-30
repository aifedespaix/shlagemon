import type { MaybeRefOrGetter } from 'vue'
import type { DexShlagemon } from '~/type/shlagemon'
import type { GauntletEstimate } from '~/utils/battleDifficulty'
import type { ScoutCause } from '~/utils/kingScouting'
import { duelHits, estimateGauntlet } from '~/utils/battleDifficulty'
import { combatTempo } from '~/utils/combat'
import { kitStatPercent } from '~/utils/enemyKit'
import { implantCritChance } from '~/utils/implants'
import { limitingFactor, strongerCandidate } from '~/utils/kingScouting'

/** Scouting report of the active Shlagémon against a whole trainer team. */
export interface KingScoutReport extends GauntletEstimate {
  /** What to fix first when the outlook is bad. */
  cause: ScoutCause
}

/**
 * Forecast a trainer fight fought in a row with a single Shlagémon, with the
 * same stats, bonuses and win heal as the real fight, and look for a better
 * fighter among the idle Shlagémons.
 *
 * @param team - Opposing team, in fighting order.
 * @param teamFor - Opposing team as it would face another fighter (king rematches copy it).
 */
export function useKingScouting(
  team: MaybeRefOrGetter<readonly DexShlagemon[]>,
  teamFor: (mon: DexShlagemon) => readonly DexShlagemon[] = () => toValue(team),
) {
  const dex = useShlagedexStore()
  const audio = useAudioStore()
  const trainerBattle = useTrainerBattleStore()

  /** Gauntlet outlook for any of the player's Shlagémons. */
  function estimate(mon: DexShlagemon): GauntletEstimate {
    const player = {
      attack: dex.effectiveAttack(mon),
      defense: dex.effectiveDefense(mon),
      types: mon.base.types.map(type => type.id),
      shiny: mon.isShiny,
      critChance: implantCritChance(mon.implants?.crit),
    }
    const globalBonus = 1 + dex.bonusPercent / 100
    const musicBonus = audio.isMusicEnabled ? 1.1 : 1
    return estimateGauntlet({
      stages: teamFor(mon).map((enemy) => {
        const hits = duelHits({
          player,
          enemy: {
            attack: enemy.attack * (1 + kitStatPercent(enemy, 'attack') / 100),
            defense: enemy.defense * (1 + kitStatPercent(enemy, 'defense') / 100),
            types: enemy.base.types.map(type => type.id),
            shiny: enemy.isShiny,
          },
          globalBonus,
          musicBonus,
          tempo: combatTempo(enemy.lvl),
        })
        return { ...hits, enemyHp: enemy.hp }
      }),
      playerMaxHp: dex.maxHp(mon),
      healPercent: trainerBattle.winHealPercent,
    })
  }

  const report = computed<KingScoutReport | null>(() => {
    const active = dex.activeShlagemon
    if (!active || !toValue(team).length)
      return null
    return {
      ...estimate(active),
      cause: limitingFactor(active, toValue(team)),
    }
  })

  /** Idle Shlagémon that would fare at least one difficulty level better. */
  const candidate = computed(() => toValue(team).length
    ? strongerCandidate(dex.shlagemons, dex.activeShlagemon, estimate)
    : null)

  return { report, candidate, estimate }
}
