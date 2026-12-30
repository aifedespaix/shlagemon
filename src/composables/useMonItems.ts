import type { Item } from '~/type/item'
import type { DexShlagemon } from '~/type/shlagemon'
import type { SlipEffectId } from '~/utils/slipEffects'
import { allItems, chromaticPotion, odorElixir, slipItems } from '~/data/items'
import { fachRepel } from '~/data/items/fachRepel'
import { findOwnedEvolution } from '~/utils/evolutionMerge'
import { slipTargetReason } from '~/utils/slipEffects'
import { keepBestTiers } from './useWornItems'

export type MonItemGroup = 'heal' | 'boost' | 'change' | 'shady'
export type MonItemKind = 'heal' | 'boost' | 'evolution' | 'chromatic' | 'elixir' | 'slip'

export interface MonItem {
  item: Item
  qty: number
  group: MonItemGroup
  kind: MonItemKind
  /** Clé de `components.shlagemon.UseItemModal.reason` quand c'est bloqué. */
  blocked: string | null
  /** Précision affichée sous l'effet (fusion, portée d'un dopant…). */
  note?: { key: string, params?: Record<string, string> }
}

export const MON_ITEM_GROUPS: MonItemGroup[] = ['heal', 'boost', 'change', 'shady']

const BOOST_TYPES = [
  'attack',
  'defense',
  'vitality',
  'xp',
  'capture',
]

/** Objets du sac qu'on peut utiliser depuis la fiche d'un Shlagémon. */
export function useMonItems(mon: () => DexShlagemon | null, bestOnly: () => boolean) {
  const inventory = useInventoryStore()
  const dex = useShlagedexStore()
  const featureLock = useFeatureLockStore()
  const panel = useMainPanelStore()
  const cooldown = useBattleItemCooldownStore()
  const finalBoss = useFinalBossStore()
  const { t } = useI18n()

  function classify(item: Item, qty: number, target: DexShlagemon): MonItem | null {
    const base = { item, qty, blocked: null }
    const isActive = dex.activeShlagemon?.id === target.id
    if (item.category === 'battle' && item.type === 'heal') {
      const blocked = dex.effectsSuspended
        ? 'arena'
        : finalBoss.isFighting && finalBoss.isKnockedOut(target.id)
          ? 'knockedOut'
          : finalBoss.isFighting && finalBoss.healsLeft <= 0
            ? 'noHeal'
            : target.hpCurrent >= dex.maxHp(target)
              ? 'fullHp'
              : cooldown.isActive ? 'cooldown' : null
      return {
        ...base,
        group: 'heal',
        kind: 'heal',
        blocked,
      }
    }
    if (item.type && BOOST_TYPES.includes(item.type) && item.category === 'passif') {
      // La vitalité ne profite qu'au principal ; les autres dopants, à toute l'équipe.
      const blocked = dex.effectsSuspended
        ? 'arena'
        : item.type === 'vitality' && !isActive
          ? 'mainOnly'
          : null
      return {
        ...base,
        group: 'boost',
        kind: 'boost',
        blocked,
        note: item.type === 'vitality'
          ? undefined
          : { key: 'team' },
      }
    }
    if (item.id === fachRepel.id) {
      return {
        ...base,
        group: 'boost',
        kind: 'boost',
        note: { key: 'team' },
      }
    }
    if (item.type === 'evolution') {
      const evo = (target.base.evolutions ?? (target.base.evolution
        ? [target.base.evolution]
        : []))
        .find(e => e.condition.type === 'item' && e.condition.value.id === item.id && e.base.id !== target.base.id)
      if (!evo)
        return null
      const note = findOwnedEvolution(target, evo.base.id, dex.shlagemons)
        ? {
            key: 'merge',
            params: {
              to: t(evo.base.name),
            },
          }
        : undefined
      return {
        ...base,
        group: 'change',
        kind: 'evolution',
        blocked: target.allowEvolution === false
          ? 'noEvolution'
          : null,
        note,
      }
    }
    if (item.id === chromaticPotion.id)
      return { ...base, group: 'change', kind: 'chromatic' }
    if (item.id === odorElixir.id) {
      return {
        ...base,
        group: 'shady',
        kind: 'elixir',
        blocked: target.rarityFollowsLevel ? 'elixirDone' : null,
      }
    }
    if (slipItems.some(s => s.id === item.id)) {
      return {
        ...base,
        group: 'shady',
        kind: 'slip',
        blocked: slipBlocked(item, target),
      }
    }
    return null
  }

  function slipBlocked(item: Item, target: DexShlagemon) {
    return slipTargetReason(item.id as SlipEffectId, target, dex.shlagemons.map(m => m.base))
      ? 'slip'
      : null
  }

  const all = computed<MonItem[]>(() => {
    const target = mon()
    if (!target)
      return []
    const inTrainerBattle = panel.current === 'trainerBattle'
    return allItems.flatMap((item) => {
      const qty = inventory.items[item.id] || 0
      const entry = qty
        ? classify(item, qty, target)
        : null
      if (!entry)
        return []
      if (featureLock.isInventoryLocked) {
        return [
          { ...entry, blocked: 'locked' },
        ]
      }
      if (inTrainerBattle && item.category !== 'battle') {
        return [
          { ...entry, blocked: 'trainer' },
        ]
      }
      return [entry]
    })
  })
  const best = computed(() => keepBestTiers(all.value))
  const hiddenCount = computed(() => all.value.length - best.value.length)
  const list = computed(() => bestOnly()
    ? best.value
    : all.value)

  return { all, list, hiddenCount }
}
