import type { BaseShlagemon, DexShlagemon } from '~/type'
import { defineStore } from 'pinia'

export interface UltraSceneItem {
  base: BaseShlagemon
  shiny: boolean
}

/**
 * File des scènes « ultra shiny » (coup critique au retour du labo). Une scène
 * à la fois, en plein écran, jouée au retour de l'expédition.
 */
export const useUltraSceneStore = defineStore('ultraScene', () => {
  const queue = ref<UltraSceneItem[]>([])
  const current = computed(() => queue.value[0] ?? null)

  function push(mon: Pick<DexShlagemon, 'base' | 'isShiny'>) {
    queue.value.push({ base: mon.base, shiny: !!mon.isShiny })
  }

  function next() {
    queue.value.shift()
  }

  return { queue, current, push, next }
})
