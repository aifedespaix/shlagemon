/**
 * Indique si le joueur connaît déjà une espèce (possédée dans le Shlagédex).
 * Sert à cacher le nom des espèces inconnues (œufs, légendaires).
 */
export function useKnownShlagemon() {
  const dex = useShlagedexStore()
  const owned = computed(() => new Set(dex.shlagemons.map(m => m.base.id)))
  return (id: string) => owned.value.has(id)
}
