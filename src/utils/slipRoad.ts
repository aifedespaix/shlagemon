import type { PriceRuleId } from '~/data/slipRoad'
import type { BaseShlagemon, DexShlagemon } from '~/type/shlagemon'
import { allShlagemons } from '~/data/shlagemons'
import { hasShiny } from '~/utils/shiny'

/** Ce qu'il faut savoir de la collection pour juger un Shlagémon proposé. */
export interface TradeContext {
  /** Identifiant du Shlagémon le plus fort en attaque (celui que prend le vendeur du Wem). */
  strongestId: string | null
}

/** Clé de texte (sous `components.pc.Oignon.reason`) quand le Shlagémon ne convient pas, sinon `null`. */
export function ineligibleReason(rule: PriceRuleId, mon: DexShlagemon, ctx: TradeContext): string | null {
  if (mon.busy)
    return 'busy'
  switch (rule) {
    case 'lvl20': return mon.lvl >= 20
      ? null
      : 'lvl20'
    case 'lvl70': return mon.lvl >= 70
      ? null
      : 'lvl70'
    case 'rar30': return mon.rarity >= 30
      ? null
      : 'rar30'
    case 'rar40': return mon.rarity >= 40
      ? null
      : 'rar40'
    case 'rar100': return mon.rarity >= 100
      ? null
      : 'rar100'
    case 'three50': return mon.rarity >= 50
      ? null
      : 'rar50'
    case 'shiny': return hasShiny(mon)
      ? null
      : 'shiny'
    case 'strongest': return mon.id === ctx.strongestId
      ? null
      : 'strongest'
    default: return null
  }
}

/** Le Shlagémon libre qui a le plus d'attaque (à égalité : niveau, puis rareté). */
export function strongestOf(mons: readonly DexShlagemon[]): DexShlagemon | null {
  let best: DexShlagemon | null = null
  for (const m of mons) {
    if (m.busy)
      continue
    if (!best
      || m.attack > best.attack
      || (m.attack === best.attack && (m.lvl > best.lvl || (m.lvl === best.lvl && m.rarity > best.rarity)))) {
      best = m
    }
  }
  return best
}

/**
 * Confirmation renforcée (recopier le nom, maintien de 3 s) : le principal, un
 * chromatique, une rareté 100, le plus fort, ou un lot de plusieurs Shlagémons.
 */
export function needsStrongConfirm(mons: readonly DexShlagemon[], activeId: string | null | undefined, rule: PriceRuleId): boolean {
  if (rule === 'strongest' || mons.length > 1)
    return true
  return mons.some(m => m.id === activeId || hasShiny(m) || m.rarity >= 100)
}

/** Nom attendu pour confirmer, sans accents ni casse. */
export function normalizeName(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036F]/g, '').trim().toLowerCase()
}

/** Forme précédente d'une espèce (celle qui évolue vers elle), s'il y en a une. */
export function previousForm(base: BaseShlagemon): BaseShlagemon | null {
  return allShlagemons.find(m =>
    m.evolution?.base.id === base.id || m.evolutions?.some(e => e.base.id === base.id),
  ) ?? null
}

export const DAY_MS = 86_400_000
/** Numéro du jour (fuseau local) : réapprovisionnement quotidien du marché. */
export function slipDay(now = Date.now()): number {
  const d = new Date(now)
  return Math.floor((now - d.getTimezoneOffset() * 60_000) / DAY_MS)
}

/** Délai avant l'avis de recherche : le lendemain, pas avant. */
export const WANTED_DELAY_MS = 20 * 60 * 60 * 1000
