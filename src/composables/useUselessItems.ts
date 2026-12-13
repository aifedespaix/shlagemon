import type { Item } from '~/type/item'
import type { UselessContext, UselessReason } from '~/utils/emmosuce'
import { allItems } from '~/data/items'
import { allShlagemons } from '~/data/shlagemons'
import { uselessReason } from '~/utils/emmosuce'

/** Objet d'évolution → bases qu'il fait évoluer (calculé une fois, les données ne changent pas). */
let targetsCache: Map<string, string[]> | null = null
function evolutionTargets(): Map<string, string[]> {
  if (targetsCache)
    return targetsCache
  const map = new Map<string, string[]>()
  for (const mon of allShlagemons) {
    const list = mon.evolutions ?? (mon.evolution
      ? [mon.evolution]
      : [])
    for (const e of list) {
      if (e.condition.type !== 'item')
        continue
      const id = e.condition.value.id
      map.set(id, [
        ...(map.get(id) ?? []),
        e.base.id,
      ])
    }
  }
  targetsCache = map
  return map
}

/** Pourquoi (ou non) un objet est jugé inutile, d'après le sac et le Shlagédex du joueur. */
export function useUselessItems() {
  const inventory = useInventoryStore()
  const dex = useShlagedexStore()
  const ctx = computed<UselessContext>(() => ({
    catalog: allItems,
    owned: id => inventory.items[id as keyof typeof inventory.items] ?? 0,
    evolutionTargets: evolutionTargets(),
    capturedBaseIds: dex.capturedBaseIds,
  }))
  function reasonOf(item: Item): UselessReason | null {
    return uselessReason(item, ctx.value)
  }
  return { reasonOf }
}
