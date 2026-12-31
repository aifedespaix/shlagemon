import type { DexShlagemon } from '~/type/shlagemon'
import type { Forecast } from '~/utils/arenaForecast'
import { forecastDuel } from '~/utils/arenaForecast'
import { combatTempo } from '~/utils/combat'
import { kitStatPercent } from '~/utils/enemyKit'
import { implantCritChance } from '~/utils/implants'

/** Pronostic d'un duel d'arène avec les mêmes bonus que le combat. */
export function useArenaForecast() {
  const dex = useShlagedexStore()
  const audio = useAudioStore()
  const arena = useArenaStore()

  return (ally: DexShlagemon, foe: DexShlagemon): Forecast => forecastDuel({
    ally: {
      attack: dex.effectiveAttack(ally),
      defense: dex.effectiveDefense(ally),
      hp: dex.maxHp(ally),
      types: ally.base.types.map(type => type.id),
      shiny: ally.isShiny,
      critChance: implantCritChance(ally.implants?.crit),
    },
    foe: {
      attack: foe.attack * (1 + kitStatPercent(foe, 'attack') / 100),
      defense: foe.defense * (1 + kitStatPercent(foe, 'defense') / 100),
      hp: foe.hp,
      heals: foe.kit?.heals,
      healPercent: foe.kit?.healPercent,
      types: foe.base.types.map(type => type.id),
      shiny: foe.isShiny,
    },
    globalBonus: 1 + dex.bonusPercent / 100,
    musicBonus: audio.isMusicEnabled ? 1.1 : 1,
    tempo: combatTempo(foe.lvl),
    // Même cadence que arena/Duel : un coup par camp toutes les 500 ms, divisées par la vitesse.
    tickMs: 500 / arena.speed,
  })
}
