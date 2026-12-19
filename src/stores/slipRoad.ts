import type { SlipListing } from '~/data/slipRoad'
import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'
import wem from '~/data/shlagemons/wem'
import { priceCount, slipListing, slipListings } from '~/data/slipRoad'
import { ineligibleReason, needsStrongConfirm, slipDay, strongestOf, WANTED_DELAY_MS } from '~/utils/slipRoad'

/** Trace d'un Shlagémon déposé : ce que « Mes dépôts » et l'avis de recherche racontent. */
export interface SlipDeposit {
  readonly id: string
  /** Clé de texte du nom de l'espèce. */
  readonly name: string
  readonly baseId: string
  readonly shiny: boolean
  readonly lvl: number
  readonly at: number
  readonly listing: string
  /** L'avis de recherche a déjà été montré. */
  wantedShown: boolean
}

export type SlipTradeResult
  = | { ok: true, deposits: SlipDeposit[], listing: SlipListing }
    | { ok: false, reason: string }

/**
 * Slip Road : le marché noir du cybercafé de Clito Land. On y donne un ou
 * plusieurs Shlagémons contre un objet. L'échange est validé et enregistré en
 * une seule fois : fermer l'onglet pendant l'animation ne change rien.
 */
export const useSlipRoadStore = defineStore('slipRoad', () => {
  const dex = useShlagedexStore()
  const inventory = useInventoryStore()
  const game = useGameStore()
  const lootBox = useLootBoxStore()

  /** Le joueur a trouvé le fichier dans la corbeille (ouvre l'icône sur le bureau). */
  const discovered = ref(false)
  /** Le circuit a déjà été construit une fois (les fois suivantes sont plus courtes). */
  const booted = ref(false)
  /** Jour du réapprovisionnement pour `sold`. */
  const stockDay = ref(0)
  /** Exemplaires vendus par annonce, aujourd'hui (ou depuis toujours pour un unique). */
  const sold = ref<Record<string, number>>({})
  const deposits = ref<SlipDeposit[]>([])
  const nextNumber = ref(4412)
  /** Ouvrir Oignon directement sur « Mes dépôts » (clic sur l'avis de recherche). Jamais sauvegardé. */
  const wantDeposits = ref(false)

  function syncDay(now = Date.now()) {
    const day = slipDay(now)
    if (stockDay.value === day)
      return
    stockDay.value = day
    for (const l of slipListings) {
      if (!l.unique)
        delete sold.value[l.id]
    }
  }

  function left(listing: SlipListing, now = Date.now()): number {
    syncDay(now)
    return Math.max(0, listing.stock - (sold.value[listing.id] ?? 0))
  }

  const strongest = computed(() => strongestOf(dex.shlagemons))

  /** Le Wem est déjà dans la collection : l'annonce disparaît. */
  const hasWem = computed(() => dex.shlagemons.some(m => m.base.id === wem.id))

  /** Pourquoi l'annonce ne peut pas être achetée maintenant (clé de texte), ou `null`. */
  function unavailable(listing: SlipListing, now = Date.now()): string | null {
    if (listing.reward.kind === 'wem' && hasWem.value)
      return 'hasWem'
    if (left(listing, now) <= 0)
      return 'soldOut'
    const free = dex.shlagemons.filter(m => !m.busy)
    if (free.length <= (listing.reward.kind === 'wem'
      ? 0
      : priceCount[listing.rule])) {
      return 'needMore'
    }
    return null
  }

  function reasonFor(listing: SlipListing, mon: DexShlagemon): string | null {
    return ineligibleReason(listing.rule, mon, { strongestId: strongest.value?.id ?? null })
  }

  function strongConfirm(listing: SlipListing, mons: DexShlagemon[]): boolean {
    return needsStrongConfirm(mons, dex.activeShlagemon?.id, listing.rule)
  }

  /** Effectue l'échange (rien n'est modifié si une règle n'est pas respectée). */
  function trade(listingId: string, monIds: string[], now = Date.now()): SlipTradeResult {
    const listing = slipListing(listingId)
    if (!listing)
      return { ok: false, reason: 'unknown' }
    const why = unavailable(listing, now)
    if (why)
      return { ok: false, reason: why }
    if (new Set(monIds).size !== priceCount[listing.rule] || monIds.length !== priceCount[listing.rule])
      return { ok: false, reason: 'count' }
    const mons = monIds.map(id => dex.shlagemons.find(m => m.id === id))
    if (mons.some(m => !m))
      return { ok: false, reason: 'unknown' }
    const given = mons as DexShlagemon[]
    if (given.some(m => reasonFor(listing, m)))
      return { ok: false, reason: 'rule' }

    const made: SlipDeposit[] = given.map((m) => {
      const record: SlipDeposit = {
        id: `SR-${nextNumber.value++}`,
        name: m.base.name,
        baseId: m.base.id,
        shiny: m.isShiny,
        lvl: m.lvl,
        at: now,
        listing: listing.id,
        wantedShown: false,
      }
      return record
    })
    // Tout est décidé : on retire, on remet, on enregistre.
    for (const m of given)
      dex.releaseShlagemon(m, { silent: true })
    sold.value[listing.id] = (sold.value[listing.id] ?? 0) + 1
    deposits.value.unshift(...made)
    const r = listing.reward
    if (r.kind === 'item')
      inventory.add(r.id, r.qty)
    else if (r.kind === 'wem')
      dex.createShlagemon(wem)
    else if (r.kind === 'box')
      lootBox.grant(r.tier, 'slip-road')
    else
      game.addShlagpur(r.amount)
    return { ok: true, deposits: made, listing }
  }

  /** Avis de recherche à montrer maintenant (un seul par dépôt, le lendemain). */
  function dueWanted(now = Date.now()): SlipDeposit[] {
    return deposits.value.filter(d => !d.wantedShown && now - d.at >= WANTED_DELAY_MS)
  }

  function markWantedShown(id: string) {
    const d = deposits.value.find(x => x.id === id)
    if (d)
      d.wantedShown = true
  }

  function reset() {
    discovered.value = false
    booted.value = false
    stockDay.value = 0
    sold.value = {}
    deposits.value = []
    nextNumber.value = 4412
  }

  return {
    discovered,
    booted,
    wantDeposits,
    sold,
    deposits,
    stockDay,
    nextNumber,
    strongest,
    hasWem,
    left,
    unavailable,
    reasonFor,
    strongConfirm,
    trade,
    dueWanted,
    markWantedShown,
    reset,
  }
}, {
  persist: {
    pick: [
      'discovered',
      'booted',
      'stockDay',
      'sold',
      'deposits',
      'nextNumber',
    ],
  },
})
