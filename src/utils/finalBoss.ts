import type { TypeName } from '~/type'
import type { BaseShlagemon, DexShlagemon } from '~/type/shlagemon'
import type { EnemyKit, KitBuffType } from '~/utils/enemyKit'
import { ANOMALY_MAX_LEVEL, ANOMALY_MAX_RARITY } from '~/constants/progression'
import { merdantBoss } from '~/data/finalBoss'
import { duelHits } from '~/utils/battleDifficulty'
import { bossDamageMultiplier, combatTempo, getTypeMultiplier } from '~/utils/combat'
import { applyCurrentStats, baseStats, createDexShlagemon, levelBoost, statWithRarity } from '~/utils/dexFactory'
import { applyEnemyKit } from '~/utils/enemyKit'

/** Niveau et rareté de tous les adversaires du boss final. */
export const FINAL_BOSS_LEVEL = ANOMALY_MAX_LEVEL
export const FINAL_BOSS_RARITY = ANOMALY_MAX_RARITY
/** Point de sauvegarde (soin des survivants) tous les N adversaires battus. */
export const FINAL_BOSS_CHECKPOINT_EVERY = 25
/** Potions de soin utilisables entre deux points de sauvegarde. */
export const FINAL_BOSS_HEALS_PER_STRETCH = 3

const BUFF_TYPES: readonly KitBuffType[] = ['attack', 'defense', 'vitality']

/**
 * File des adversaires : tout le Shlagédex dans l'ordre des zones, les
 * légendaires en dernier, puis le Professeur Merdant.
 *
 * @param bases - Tous les Shlagémons du jeu.
 * @returns Les identifiants dans l'ordre du combat.
 */
export function buildFinalBossQueue(bases: readonly BaseShlagemon[]): string[] {
  const regular = bases.filter(b => b.speciality !== 'legendary')
  const legendary = bases.filter(b => b.speciality === 'legendary')
  return [
    ...regular,
    ...legendary,
  ].map(b => b.id).concat(merdantBoss.id)
}

/** Dernier point de sauvegarde atteint pour une progression donnée. */
export function lastCheckpoint(index: number): number {
  return Math.floor(Math.max(0, index) / FINAL_BOSS_CHECKPOINT_EVERY) * FINAL_BOSS_CHECKPOINT_EVERY
}

/**
 * Potions de l'adversaire : une potion de stats (+25 %) et un soin pour la plupart,
 * deux soins et un bonus plus fort pour les légendaires, davantage pour Merdant.
 */
export function finalBossKit(base: BaseShlagemon, rng: () => number = Math.random): EnemyKit {
  if (base.id === merdantBoss.id) {
    return {
      buff: { type: 'vitality', percent: 50 },
      heals: 2,
      healPercent: 50,
    }
  }
  const legendary = base.speciality === 'legendary'
  const type = BUFF_TYPES[Math.min(BUFF_TYPES.length - 1, Math.floor(rng() * BUFF_TYPES.length))]
  return {
    buff: {
      type,
      percent: legendary ? 50 : 25,
    },
    heals: legendary ? 2 : 1,
    healPercent: 35,
  }
}

/** Crée l'adversaire : chromatique, niveau 200, rareté 200, avec ses potions. */
export function createFinalBossEnemy(base: BaseShlagemon, rng: () => number = Math.random): DexShlagemon {
  const enemy = createDexShlagemon(base, true, FINAL_BOSS_LEVEL, FINAL_BOSS_RARITY, FINAL_BOSS_RARITY)
  enemy.isShiny = true
  enemy.rarityFollowsLevel = false
  // Le boss est calé au point près : aucun tirage.
  delete enemy.genes
  applyCurrentStats(enemy)
  applyEnemyKit(enemy, finalBossKit(base, rng))
  enemy.hpCurrent = enemy.hp
  return enemy
}

/**
 * Multiplicateur de dégâts du boss final, calé sur un duel miroir 200/200
 * (adversaire chromatique, joueur normal, sans bonus) : le combat dure alors
 * `BOSS_TARGET_HITS_TO_KILL` coups. Il ne dépend pas du Shlagémon en jeu : changer
 * de compagnon change vraiment le rapport de force.
 */
export function finalBossDamageMultiplier(): number {
  const boost = levelBoost(FINAL_BOSS_LEVEL)
  const attack = Math.floor(statWithRarity(baseStats.attack, FINAL_BOSS_RARITY) * boost)
  const defense = Math.floor(statWithRarity(baseStats.defense, FINAL_BOSS_RARITY) * boost)
  const hp = Math.floor(statWithRarity(baseStats.hp, FINAL_BOSS_RARITY) * boost / 5) * 5
  const { playerHit, enemyHit } = duelHits({
    player: {
      attack,
      defense,
      types: ['normal'],
      shiny: false,
    },
    enemy: {
      attack,
      defense,
      types: ['normal'],
      shiny: true,
    },
    globalBonus: 1,
    musicBonus: 1,
    tempo: combatTempo(FINAL_BOSS_LEVEL),
  })
  return bossDamageMultiplier(playerHit, enemyHit, hp, hp)
}

export interface BossCandidate {
  id: string
  types: readonly TypeName[]
  /** Puissance brute (attaque × PV effectifs) pour départager. */
  power: number
}

function typeProduct(attacker: TypeName, defenders: readonly TypeName[]): number {
  return defenders.reduce((acc, d) => acc * getTypeMultiplier(attacker, d).multiplier, 1)
}

/**
 * Choisit le meilleur remplaçant quand ton Shlagémon tombe : avantage de types
 * d'abord (ce qu'il inflige sur ce qu'il reçoit), puis puissance.
 *
 * @returns L'identifiant du remplaçant, ou `null` s'il n'en reste aucun.
 */
export function pickBossReplacement(candidates: readonly BossCandidate[], enemyTypes: readonly TypeName[]): string | null {
  let best: { id: string, score: number } | null = null
  for (const c of candidates) {
    const types = c.types.length
      ? c.types
      : (['normal'] as TypeName[])
    const offense = types.reduce((a, t) => a + typeProduct(t, enemyTypes), 0) / types.length
    const enemyTypesSafe = enemyTypes.length
      ? enemyTypes
      : (['normal'] as TypeName[])
    const defense = enemyTypesSafe.reduce((a, t) => a + typeProduct(t, types), 0) / enemyTypesSafe.length
    const score = (offense / Math.max(0.25, defense)) * Math.sqrt(Math.max(1, c.power))
    if (!best || score > best.score)
      best = { id: c.id, score }
  }
  return best?.id ?? null
}
