import type { BaseShlagemon, DexShlagemon } from '~/type/shlagemon'
import { applyCurrentStats, applyStats } from '~/utils/dexFactory'
import { previousForm } from '~/utils/slipRoad'

/** Les arnaques de Slip Road, une par objet : ce qui arrive vraiment au Shlagémon. */
export type SlipEffectId = 'slip-berserk' | 'slip-shield' | 'slip-prodige' | 'slip-stone' | 'slip-cert' | 'slip-rest' | 'slip-xp'

export const DAY = 86_400_000

/** Pourquoi un Shlagémon ne peut pas recevoir l'objet (clé de texte), ou `null`. */
export function slipTargetReason(id: SlipEffectId, mon: DexShlagemon, owned: readonly BaseShlagemon[]): string | null {
  if (id === 'slip-stone') {
    const prev = previousForm(mon.base)
    if (prev && owned.some(b => b.id === prev.id))
      return 'prevOwned'
  }
  return null
}

/** Applique l'effet réel à `mon`. Renvoie la clé de texte du résultat (`stores.slipItem.result.<clé>`). */
export function applySlipEffect(id: SlipEffectId, mon: DexShlagemon, now = Date.now()): 'attack' | 'defense' | 'level' | 'devolved' | 'nothing' | 'rarity' | 'exhausted' | 'xp' {
  switch (id) {
    case 'slip-berserk':
      mon.sabotage = { ...mon.sabotage, attack: true }
      applyCurrentStats(mon)
      return 'attack'
    case 'slip-shield':
      mon.sabotage = { ...mon.sabotage, defense: true }
      applyCurrentStats(mon)
      return 'defense'
    case 'slip-prodige':
      mon.lvl = 1
      mon.xp = 0
      if (mon.rarityFollowsLevel)
        mon.rarity = 1
      applyStats(mon)
      applyCurrentStats(mon)
      return 'level'
    case 'slip-stone': {
      const prev = previousForm(mon.base)
      if (!prev)
        return 'nothing'
      mon.base = prev
      applyStats(mon)
      applyCurrentStats(mon)
      return 'devolved'
    }
    case 'slip-cert':
      mon.rarity = 1
      mon.rarityFollowsLevel = false
      applyStats(mon)
      applyCurrentStats(mon)
      return 'rarity'
    case 'slip-rest':
      mon.fatigue = 100
      mon.fatigueAt = now
      mon.exhaustedUntil = now + DAY
      return 'exhausted'
    case 'slip-xp':
      mon.xpFrozenUntil = now + DAY
      return 'xp'
  }
}
