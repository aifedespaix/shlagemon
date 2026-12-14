import type { DexShlagemon } from '~/type/shlagemon'
import { BASE_MAX_RARITY } from '~/constants/progression'

/** Pourquoi capturer cet ennemi vaut le coup, du plus précieux au moins précieux. */
export type CaptureInterest = 'shiny' | 'new' | 'rarity'

/** Écart de rareté à partir duquel un doublon est jugé intéressant (au lieu du +1 habituel). */
export const RARITY_INTEREST_GAP = 2

/**
 * Indique si capturer `enemy` apporte quelque chose au joueur :
 * - `shiny` : un shiny que le joueur ne possède pas encore pour cette espèce ;
 * - `new` : une espèce absente du Shlagédex ;
 * - `rarity` : un doublon de rareté nettement supérieure à celle possédée.
 * Renvoie `null` quand la capture n'apporte rien de notable.
 */
export function getCaptureInterest(enemy: DexShlagemon, owned: readonly DexShlagemon[], maxRarity = BASE_MAX_RARITY): CaptureInterest | null {
  const same = owned.filter(mon => mon.base.id === enemy.base.id)
  if (enemy.isShiny && !same.some(mon => mon.isShiny))
    return 'shiny'
  if (!same.length)
    return 'new'
  const best = Math.max(...same.map(mon => mon.rarity))
  if (best < maxRarity && enemy.rarity - best >= RARITY_INTEREST_GAP)
    return 'rarity'
  return null
}

/**
 * Ce qu'apporte la capture d'un doublon, selon les règles de `captureEnemy` :
 * - `rarity` : la rareté monte de `gain` et l'exemplaire possédé perd autant de niveaux ;
 * - `shiny` : rareté déjà maximale, mais la capture ajoute le shiny ;
 * - `max` : rareté déjà maximale, la capture n'apporte rien.
 */
export type DuplicateOutcome
  = | { kind: 'rarity', gain: number }
    | { kind: 'shiny' }
    | { kind: 'max' }

/**
 * Effet d'une capture de `enemy` sur l'exemplaire déjà possédé, ou `null` si
 * l'espèce n'est pas possédée (première capture) ou si l'ennemi est un
 * légendaire fusionné à part.
 */
export function getDuplicateOutcome(enemy: DexShlagemon, owned: readonly DexShlagemon[], maxRarity = BASE_MAX_RARITY): DuplicateOutcome | null {
  const existing = owned.find(mon => mon.base.id === enemy.base.id)
  if (!existing)
    return null
  if (enemy.captureProfile === 'legendary' && enemy.base.speciality !== 'legendary')
    return null
  if (existing.rarity >= maxRarity) {
    return enemy.isShiny && !existing.isShiny
      ? { kind: 'shiny' }
      : { kind: 'max' }
  }
  const gain = Math.min(maxRarity - existing.rarity, Math.max(1, enemy.rarity - existing.rarity))
  return { kind: 'rarity', gain }
}
