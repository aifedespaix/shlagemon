import { defineStore } from 'pinia'

/**
 * Compteur de pitié des œufs psy (voir `applyPsyPity` dans `stores/egg.ts`).
 * Store à part : le store des œufs a un sérialiseur dédié au seul incubateur.
 */
export const useEggPityStore = defineStore('eggPity', () => {
  /** Œufs psy mis à couver depuis le dernier Wem. */
  const psyEggsWithoutWem = ref(0)

  function reset() {
    psyEggsWithoutWem.value = 0
  }

  return { psyEggsWithoutWem, reset }
}, {
  persist: true,
})
