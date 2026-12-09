import type { LootBoxEntry, LootGift, LootOpening, LootPity, LootSource, LootTierId } from '~/type/lootbox'
import { defineStore } from 'pinia'
import { lootTiers } from '~/data/lootbox/tiers'
import { villageZones } from '~/data/zones/villages'
import { applyLootFloor, floorIndexes } from '~/utils/lootFloor'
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

  /** Dernier « Tout ouvrir », pour le récapitulatif. */
  const lastBatch = ref<LootOpening[] | null>(null)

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
   * Objets « connus » du joueur : ceux qu'il possède et ceux que vendent les
   * boutiques des villages qu'il a débloqués. Sert de plancher de palier.
   */
  function knownItemIds(): string[] {
    const ids: string[] = useInventoryStore().list.map(e => e.item.id)
    const dex = useShlagedexStore()
    const { canAccess } = useZoneAccess(toRef(dex, 'highestLevel'))
    for (const village of villageZones) {
      if (village.type !== 'village' || !canAccess(village))
        continue
      for (const poi of Object.values(village.pois)) {
        if (poi.type === 'shop')
          poi.items?.forEach(i => ids.push(i.id))
      }
    }
    return ids
  }

  /**
   * Ouvre une boîte : tire, applique les gains, la retire de la file.
   * @returns Les cadeaux, ou `null` si la boîte n'existe pas (ou plus).
   */
  function open(id: string, rng: () => number = Math.random, floors = floorIndexes(knownItemIds())): LootGift[] | null {
    const index = pending.value.findIndex(b => b.id === id)
    if (index === -1)
      return null
    const box = pending.value[index]
    const result = rollBox(lootTiers[box.tier], rng, pity.value)
    // Plancher de palier : jamais de petite potion/ball si on a déjà mieux.
    result.gifts = result.gifts.map(g => applyLootFloor(g, floors))
    result.gifts.forEach(apply)
    pending.value.splice(index, 1)
    pity.value = result.pity
    lastOpening.value = { tier: box.tier, gifts: result.gifts }
    return result.gifts
  }

  /**
   * Ouvre toutes les boîtes en attente d'un coup, sans animation individuelle.
   * @returns Le détail par boîte, ou `null` s'il n'y en avait aucune.
   */
  function openAll(rng: () => number = Math.random): LootOpening[] | null {
    const floors = floorIndexes(knownItemIds())
    const done: LootOpening[] = []
    for (const box of [...pending.value]) {
      const gifts = open(box.id, rng, floors)
      if (gifts)
        done.push({ tier: box.tier, gifts })
    }
    if (!done.length)
      return null
    lastBatch.value = done
    return done
  }

  function reset() {
    pending.value = []
    pity.value = { epic: 0, legendary: 0 }
    granted.value = {}
    lastOpening.value = null
    lastBatch.value = null
  }

  return {
    pending,
    pity,
    granted,
    lastOpening,
    lastBatch,
    count,
    grant,
    open,
    openAll,
    reset,
  }
}, {
  persist: true,
})
