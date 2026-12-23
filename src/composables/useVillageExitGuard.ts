import type { VillageExitGuard } from '~/stores/villageExit'
import { getActivePinia } from 'pinia'
import { onScopeDispose } from 'vue'
import { useVillageExitStore } from '~/stores/villageExit'

/** Demande une confirmation avant de quitter le lieu tant que `guard` renvoie un texte. */
export function useVillageExitGuard(guard: () => VillageExitGuard | null): void {
  // Composant monté seul (tests) : sans Pinia il n'y a pas de sortie à garder.
  if (!getActivePinia())
    return
  const unregister = useVillageExitStore().register(guard)
  onScopeDispose(unregister)
}
