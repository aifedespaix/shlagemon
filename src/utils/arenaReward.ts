/** Niveaux de loot box, du plus courant au plus rare. */
export type ArenaBoxTier = 'normal' | 'rare' | 'epic' | 'legendary'

/** Boîte offerte à la première victoire de chaque arène. */
const FIRST_WIN_TIER: Record<string, ArenaBoxTier> = {
  arena20: 'normal',
  arena40: 'rare',
  arena60: 'rare',
  arena80: 'epic',
}

/** Boîte offerte par palier de Défi (1 à 3). */
const CHALLENGE_TIER: Record<1 | 2 | 3, ArenaBoxTier> = {
  1: 'rare',
  2: 'epic',
  3: 'legendary',
}

/** Niveau de boîte gagné en terminant l'arène (`challenge` 0 = première victoire). */
export function arenaBoxTier(arenaId: string, challenge: 0 | 1 | 2 | 3): ArenaBoxTier {
  return challenge === 0
    ? FIRST_WIN_TIER[arenaId] ?? 'normal'
    : CHALLENGE_TIER[challenge]
}
