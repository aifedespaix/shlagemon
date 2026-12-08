import type { LootBoxEntry, LootGift, LootPity, LootSource, LootTierId } from '~/type/lootbox'
import { defineStore } from 'pinia'
import { lootTiers } from '~/data/lootbox/tiers'
import { rollBox } from '~/utils/lootRoll'

/**
 * Boîtes de récompense (loot boxes). Voir `docs/lootbox.md`.
 *
 * Point d'entrée pour toute fonctionnalité qui veut offrir une boîte :
 * `useLootBoxStore().grant('rare', 'arena', 'arena40:first')`.
 * L'ouverture tire, applique les gains et retire la boîte d'un seul geste
 * synchrone ; l'animation ne fait que rejouer `lastOpening`.
 */
export const useLootBoxStore = defineStore('lootBox', () => {
  const pending = ref<LootBoxEntry[]>([])
  const pity = ref<LootPity>({ epic: 0, legendary: 0 })
  /** Clés de récompenses déjà données (une clé ne donne qu'une boîte). */
  const granted = ref<Record<string, true>>({})
  /** Dernière ouverture, pour rejouer l'animation après un rechargement. */
  const lastOpening = ref<{ tier: LootTierId, gifts: LootGift[] } | null>(null)

  const count = computed(() => pending.value.length)

  /**
   * Ajoute une boîte à la file « à ouvrir ».
   * @param tier Niveau de la boîte.
   * @param source Fonctionnalité qui l'offre.
   * @param key Clé d'unicité : si elle a déjà donné une boîte, rien n'est ajouté.
   * @returns L'identifiant de la boîte, ou `null` si la clé était déjà utilisée.
   */
  function grant(tier: LootTierId, source: LootSource, key?: string): string | null {
    if (key && granted.value[key])
      return null
    if (key)
      granted.value[key] = true
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    pending.value.push({
      id,
      tier,
      source,
      key,
      at: Date.now(),
    })
    return id
  }

  /** Applique un cadeau via les stores existants (inventaire, œufs, monnaies). */
  function apply(gift: LootGift) {
    if (gift.kind === 'item') {
      useInventoryStore().add(gift.id, gift.qty)
      return
    }
    const game = useGameStore()
    if (gift.currency === 'shlagidolar')
      game.addShlagidolar(gift.qty)
    else if (gift.currency === 'shlagidiamond')
      game.addShlagidiamond(gift.qty)
    else
      game.addShlagpur(gift.qty)
  }

  /**
   * Ouvre une boîte : tire, applique les gains, la retire de la file.
   * @returns Les cadeaux, ou `null` si la boîte n'existe pas (ou plus).
   */
  function open(id: string, rng: () => number = Math.random): LootGift[] | null {
    const index = pending.value.findIndex(b => b.id === id)
    if (index === -1)
      return null
    const box = pending.value[index]
    const result = rollBox(lootTiers[box.tier], rng, pity.value)
    result.gifts.forEach(apply)
    pending.value.splice(index, 1)
    pity.value = result.pity
    lastOpening.value = { tier: box.tier, gifts: result.gifts }
    return result.gifts
  }

  function reset() {
    pending.value = []
    pity.value = { epic: 0, legendary: 0 }
    granted.value = {}
    lastOpening.value = null
  }

  return {
    pending,
    pity,
    granted,
    lastOpening,
    count,
    grant,
    open,
    reset,
  }
}, {
  persist: true,
})
