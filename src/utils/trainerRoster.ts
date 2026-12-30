import type { BaseShlagemon, DexShlagemon } from '~/type/shlagemon'
import type { Trainer } from '~/type/trainer'
import { allShlagemons } from '~/data/shlagemons'
import { duoRarityRange, isDuoRequired } from '~/utils/duo'
import { applyEnemyKit, rollEnemyKit } from '~/utils/enemyKit'
import { applyCurrentStats, applyStats, createDexShlagemon } from './dexFactory'

/**
 * Gap between the player's highest wild level and the lowest rarity a zone
 * king may field. Kings never bring trash: their rarity starts this close to
 * the top of what the player can meet in the wild.
 */
export const KING_RARITY_GAP = 20

/** Rarity bounds of a trainer's Shlagémons. */
export interface RarityRange {
  min: number
  max: number
}

/** What a trainer roster depends on, read from the player's progress. */
export interface TrainerRosterContext {
  /** Max level of the zone the fight happens in (`1` outside wild zones). */
  zoneMaxLevel: number
  /** Max level of the highest wild zone the player has unlocked. */
  highestWildLevel: number
  /** Zone kings use a rarity floor, regular trainers do not. */
  isKing: boolean
  /** Meilleur niveau du joueur : les rois s'y adaptent (voir `adaptiveKingLevel`). */
  playerLevel?: number
  /** L'anomalie est active : la rareté sauvage monte jusqu'à 200 (utile aux duos). */
  anomalyActive?: boolean
  /** Rang de la revanche contre un roi (0 = premier combat). */
  rematch?: number
}

/** Une évolution toutes les deux revanches, tant que l'espèce en a. */
export function rematchForm(base: BaseShlagemon, rank: number): BaseShlagemon {
  let form = base
  for (let i = 0; i < Math.floor(rank / 2); i++) {
    const next = form.evolution ?? form.evolutions?.[0]
    if (!next)
      break
    form = next.base
  }
  return form
}

/** Un roi suit le meilleur niveau du joueur moins ce retard (le dernier Shlagémon du roi). */
export const KING_ADAPT_LAG = 2
/** Au plus ce nombre de niveaux au-dessus du niveau normal du roi. */
export const KING_ADAPT_MAX_BONUS = 10

/**
 * Niveau d'un Shlagémon de roi quand le joueur est très en avance : le dernier
 * suit `playerLevel - KING_ADAPT_LAG`, les précédents baissent d'un niveau chacun.
 * Jamais sous le niveau normal, jamais plus de `KING_ADAPT_MAX_BONUS` au-dessus, 99 max.
 */
export function adaptiveKingLevel(baseLevel: number, fromLast: number, playerLevel?: number): number {
  if (!playerLevel)
    return baseLevel
  const wanted = playerLevel - KING_ADAPT_LAG - fromLast
  return Math.min(99, Math.max(baseLevel, Math.min(wanted, baseLevel + KING_ADAPT_MAX_BONUS)))
}

/**
 * Rarity bounds of a trainer's Shlagémons for the player's current progress.
 *
 * @param highestWildLevel - Max level of the highest unlocked wild zone.
 * @param isKing - Whether the trainer is a zone king.
 */
export function trainerRarityRange(highestWildLevel: number, isKing: boolean): RarityRange {
  const max = Math.max(1, highestWildLevel)
  return {
    min: isKing
      ? Math.max(1, max - KING_RARITY_GAP)
      : 1,
    max,
  }
}

/**
 * Level of the Shlagémon at `index` in a trainer's team. String specs scale on
 * the zone: the last one sits one level above the zone cap.
 */
export function trainerMonLevel(trainer: Trainer, index: number, zoneMaxLevel: number): number {
  if (zoneMaxLevel === 99)
    return 99
  const spec = trainer.shlagemons[index]
  if (spec && typeof spec !== 'string')
    return spec.level
  return zoneMaxLevel + 1 - (trainer.shlagemons.length - 1 - index)
}

/** Rareté maximale d'un boss de dresseur (rareté alignée sur le niveau). */
export const TRAINER_BOSS_MAX_RARITY = 100

/**
 * Indice du « boss » d'une équipe de dresseur ordinaire : son dernier
 * Shlagémon, dont la rareté vaut son niveau. Pas de boss pour un dresseur
 * seul (un seul Shlagémon) ni pour les rois, déjà tous de haute rareté.
 */
export function trainerBossIndex(teamSize: number, isKing: boolean): number {
  return !isKing && teamSize >= 2
    ? teamSize - 1
    : -1
}

/** Rareté fixe tirée à plat dans la fourchette d'un duo (pas la courbe en x² des sauvages). */
function duoRarity(range: RarityRange): [number, number] {
  const r = range.min + Math.floor(Math.random() * (range.max - range.min + 1))
  return [r, r]
}

function findBase(id: string): BaseShlagemon | undefined {
  return allShlagemons.find(b => b.id === id)
}

/**
 * Roll a trainer's whole team at once, so it can be shown before the fight
 * and fought exactly as shown.
 *
 * Specs pointing to an unknown Shlagémon are skipped.
 */
export function createTrainerRoster(trainer: Trainer, context: TrainerRosterContext): DexShlagemon[] {
  const { min, max } = trainerRarityRange(context.highestWildLevel, context.isKing)
  const duo = isDuoRequired(context.zoneMaxLevel, context.isKing)
  const duoRange = duoRarityRange(context.highestWildLevel, Boolean(context.anomalyActive))
  const bossIndex = trainerBossIndex(trainer.shlagemons.length, context.isKing)
  return trainer.shlagemons.flatMap((spec, index) => {
    const rank = context.isKing
      ? context.rematch ?? 0
      : 0
    const found = findBase(typeof spec === 'string'
      ? spec
      : spec.baseId)
    if (!found)
      return []
    const base = rematchForm(found, rank)
    const baseLevel = trainerMonLevel(trainer, index, context.zoneMaxLevel)
    const level = context.isKing && typeof spec === 'string'
      ? adaptiveKingLevel(baseLevel, trainer.shlagemons.length - 1 - index, context.playerLevel)
      : baseLevel
    const mon = index === bossIndex
      ? createDexShlagemon(base, false, level, Math.min(TRAINER_BOSS_MAX_RARITY, level), Math.min(TRAINER_BOSS_MAX_RARITY, level))
      : duo
        ? createDexShlagemon(base, false, level, ...duoRarity(duoRange))
        : createDexShlagemon(base, false, level, max, min)
    applyEnemyKit(mon, rollEnemyKit(level, context.isKing))
    return [mon]
  })
}

/** Ce qu'une revanche copie sur le Shlagémon du joueur. */
export type ChampionProfile = Pick<DexShlagemon, 'lvl' | 'rarity'>

/**
 * Revanche contre un roi : le Shlagémon adverse prend le niveau et la rareté de
 * celui du joueur, qui ne gagne plus que par les types et les objets. Espèce,
 * sexe, shiny et gènes ne changent pas.
 *
 *
 * @param mon - Shlagémon du roi, à son niveau normal.
 * @param champion - Niveau et rareté du Shlagémon du joueur.
 * @param kitRolls - Tirages gardés d'un champion à l'autre, pour que changer de
 * Shlagémon ne permette pas de retirer les potions du roi au sort.
 */
export function mirrorChampion(mon: DexShlagemon, champion: ChampionProfile, kitRolls: readonly number[]): DexShlagemon {
  const copy: DexShlagemon = {
    ...mon,
    lvl: champion.lvl,
    rarity: champion.rarity,
    kit: undefined,
  }
  applyStats(copy)
  applyCurrentStats(copy)
  let roll = 0
  applyEnemyKit(copy, rollEnemyKit(copy.lvl, true, () => kitRolls[roll++] ?? 0))
  return copy
}

/**
 * Fresh, full-health copy of a scouted Shlagémon, used as the actual opponent.
 * Rarity, level, sex and shininess are kept so the fight matches the preview.
 */
export function cloneForBattle(mon: DexShlagemon): DexShlagemon {
  const copy = createDexShlagemon(mon.base, mon.isShiny, mon.lvl, mon.rarity, mon.rarity)
  copy.sex = mon.sex
  copy.isShiny = mon.isShiny
  // Même tirage que l'aperçu.
  copy.genes = mon.genes
  // Certaines espèces (Wem) alignent leur rareté sur le niveau : l'aperçu prime.
  copy.rarity = mon.rarity
  applyStats(copy)
  applyCurrentStats(copy)
  applyEnemyKit(copy, mon.kit)
  return copy
}
