import type { LootBoxEntry, LootContext, LootGift, LootOpening, LootPity, LootSource, LootTierId } from '~/type/lootbox'
import { defineStore } from 'pinia'
import { festivalById } from '~/data/festivals'
import { kingBoxTiers, lootTiers } from '~/data/lootbox/tiers'
import { savageZones } from '~/data/zones/savages'
import { villageZones } from '~/data/zones/villages'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { notifyAchievement } from '~/stores/achievements'
import { dayKey } from '~/utils/dayKey'
import { diamondsPerKing, dollarsPerWin, SHLAGPUR_PER_MINUTE } from '~/utils/lootEconomy'
import { floorIndexes } from '~/utils/lootFloor'
import { rollBox } from '~/utils/lootRoll'
import { openAction } from '~/utils/notificationActions'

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
  /** Jour de la dernière boîte donnée pour chaque clé quotidienne. */
  const daily = ref<Record<string, string>>({})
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
  /** `silent` : pas de ligne au journal (distribution groupée, annoncée en une fois). */
  function grant(tier: LootTierId, source: LootSource, key?: string, silent = false, festival?: string): string | null {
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
      festival,
    })
    // Journal line only (level 0): the feature that gives the box already shows it.
    // The shortcut opens the loot box manager.
    if (source !== 'debug' && !silent) {
      const { t } = i18n.global
      toast(t('stores.lootBox.granted', {
        tier: t(`components.lootbox.tier.${tier}`),
      }), {
        category: 'money',
        level: 0,
        action: openAction('lootbox'),
      })
    }
    return id
  }

  /** Une clé quotidienne peut-elle encore donner une boîte aujourd'hui ? */
  function dailyAvailable(key: string, now = Date.now()): boolean {
    return daily.value[key] !== dayKey(now)
  }

  /**
   * Boîte limitée à une par jour calendaire et par clé (ex. une arène rejouée).
   * @returns L'identifiant de la boîte, ou `null` si la clé a déjà payé aujourd'hui.
   */
  function grantDaily(tier: LootTierId, source: LootSource, key: string, now = Date.now()): string | null {
    if (!dailyAvailable(key, now))
      return null
    daily.value[key] = dayKey(now)
    return grant(tier, source)
  }

  /**
   * Boîtes d'un roi de zone vaincu. Chaque boîte a sa clé : un roi qu'on
   * rejoue ne redonne rien.
   * @returns Les boîtes réellement ajoutées (vide si déjà données).
   */
  function grantKing(zoneId: string, maxLevel: number): { id: string, tier: LootTierId }[] {
    const given: { id: string, tier: LootTierId }[] = []
    kingBoxTiers(maxLevel).forEach((tier, i) => {
      const id = grant(tier, 'king', `king:${zoneId}:${i}`)
      if (id)
        given.push({ id, tier })
    })
    return given
  }

  /** Applique un cadeau via les stores existants (inventaire, œufs, monnaies). */
  function apply(gift: LootGift) {
    if (gift.kind === 'item') {
      useInventoryStore().add(gift.id, gift.qty)
      return
    }
    if (gift.kind === 'cosmetic') {
      useCosmeticsStore().unlock(gift.id)
      return
    }
    const game = useGameStore()
    if (gift.currency === 'shlagidolar')
      game.addShlagidolar(gift.qty, { source: 'other' })
    else if (gift.currency === 'shlagidiamond')
      game.addShlagidiamond(gift.qty)
    else if (gift.currency === 'shlagpur')
      game.addShlagpur(gift.qty)
    else if (gift.currency === 'chips')
      useCasinoStore().addChips(gift.qty)
    else
      useEtronStore().giftShares(gift.qty)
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
   * Objets d'évolution encore utiles : un Shlagémon du joueur évolue avec, sa
   * forme suivante lui manque et il n'en a pas déjà un en stock.
   */
  function neededEvolutionItems(): Set<string> {
    const mons = useShlagedexStore().shlagemons
    const species = new Set(mons.map(m => m.base.id))
    const stock = useInventoryStore().items
    const needed = new Set<string>()
    for (const mon of mons) {
      for (const evo of mon.base.evolutions ?? (mon.base.evolution
        ? [mon.base.evolution]
        : [])) {
        if (evo.condition.type === 'item' && !species.has(evo.base.id) && !stock[evo.condition.value.id])
          needed.add(evo.condition.value.id)
      }
    }
    return needed
  }

  /**
   * Ce que le jeu sait du joueur à cet instant : paliers d'objets, économie
   * (zone sauvage la plus haute accessible, dernier roi vaincu, laboratoire),
   * objets uniques déjà possédés ou portés.
   */
  function buildContext(): LootContext {
    const dex = useShlagedexStore()
    const progress = useZoneProgressStore()
    const lab = useLaboratoryStore()
    const { accessibleXpZones } = useZoneAccess(toRef(dex, 'highestLevel'))
    const reachable = accessibleXpZones.value.map(z => z.maxLevel)
    const level = Math.max(1, ...reachable)
    const { canAccess } = useZoneAccess(toRef(dex, 'highestLevel'))
    const casino = villageZones.some(v => v.type === 'village' && canAccess(v)
      && Object.values(v.pois).some(poi => poi.type === 'casino'))
    const beaten = savageZones.flatMap(z => z.type === 'sauvage' && progress.isKingDefeated(z.id)
      ? [z.maxLevel]
      : [])
    const owned = new Set<string>(useInventoryStore().list.map(e => e.item.id))
    dex.shlagemons.forEach((m) => {
      if (m.heldItemId)
        owned.add(m.heldItemId)
    })
    return {
      floors: floorIndexes(knownItemIds()),
      dollarsPerWin: dollarsPerWin(level),
      level,
      casino,
      evolutions: neededEvolutionItems(),
      etronPerWin: usePcAppsStore().isOpen('etron')
        ? dollarsPerWin(level) / useEtronStore().price
        : 0,
      cosmetics: new Set(Object.keys(useCosmeticsStore().owned)),
      diamondsPerKing: diamondsPerKing(Math.max(1, ...beaten)),
      shlagpurPerMinute: lab.unlocked
        ? SHLAGPUR_PER_MINUTE * lab.shlagpurRewardPerAsteroid
        : 0,
      owned,
      crafted: new Set(Object.keys(useWorkbenchStore().made)),
      anomaly: useAnomalyStore().active,
    }
  }

  /**
   * Ouvre une boîte : tire, applique les gains, la retire de la file.
   * Le contenu est calculé pour le joueur (`buildContext`), jamais figé.
   * @returns Les cadeaux, ou `null` si la boîte n'existe pas (ou plus).
   */
  function open(id: string, rng: () => number = Math.random, ctx: LootContext = buildContext()): LootGift[] | null {
    const index = pending.value.findIndex(b => b.id === id)
    if (index === -1)
      return null
    const box = pending.value[index]
    const result = rollBox(lootTiers[box.tier], rng, pity.value, ctx)
    const festival = box.festival
      ? festivalById(box.festival)
      : undefined
    result.gifts.push(...festival?.chest?.extras ?? [])
    if (festival?.reward && !useInventoryStore().owns(festival.reward)) {
      result.gifts.push({
        kind: 'item',
        id: festival.reward,
        qty: 1,
        rarity: 3,
      })
    }
    result.gifts.forEach(apply)
    pending.value.splice(index, 1)
    pity.value = result.pity
    lastOpening.value = { tier: box.tier, gifts: result.gifts }
    useStatsStore().recordBox(box.tier, result.gifts.reduce((n, g) => n + (g.kind === 'item'
      ? g.qty
      : 0), 0))
    notifyAchievement({ type: 'tally', key: 'box' })
    if (box.tier === 'legendary')
      notifyAchievement({ type: 'tally', key: 'legendbox' })
    return result.gifts
  }

  /**
   * Ouvre toutes les boîtes en attente d'un coup, sans animation individuelle.
   * @param ids Limite l'ouverture à ces boîtes (par défaut : toutes).
   * @returns Le détail par boîte, ou `null` s'il n'y en avait aucune.
   */
  function openAll(rng: () => number = Math.random, ids?: string[]): LootOpening[] | null {
    const done: LootOpening[] = []
    for (const box of pending.value.filter(b => !ids || ids.includes(b.id))) {
      // Contexte recalculé à chaque boîte : un anneau tiré ne peut pas ressortir.
      const gifts = open(box.id, rng, buildContext())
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
    daily.value = {}
    lastOpening.value = null
    lastBatch.value = null
  }

  return {
    pending,
    pity,
    granted,
    daily,
    lastOpening,
    lastBatch,
    count,
    grant,
    grantDaily,
    dailyAvailable,
    grantKing,
    buildContext,
    open,
    openAll,
    reset,
  }
}, {
  persist: true,
})
