import type { Trainer } from '~/types'
import { defineStore } from 'pinia'
import { trainers as trainersData } from '~/data/trainers'

/**
 * Percentage of missing health restored when a shlagemon levels up.
 */
const DEFAULT_LEVEL_UP_HEAL_PERCENT = 15

/**
 * Percentage of missing health restored after defeating a trainer.
 */
const DEFAULT_WIN_HEAL_PERCENT = 15

/** Vitesse des combats de dresseur : ×1 ou ×2. */
export type TrainerBattleSpeed = 1 | 2

export const useTrainerBattleStore = defineStore('trainerBattle', () => {
  const queue = ref<Trainer[]>([])
  const currentIndex = ref(0)
  const levelUpHealPercent = ref(DEFAULT_LEVEL_UP_HEAL_PERCENT)
  const winHealPercent = ref(DEFAULT_WIN_HEAL_PERCENT)
  /** Préférence du joueur, mémorisée entre les combats et les sessions. */
  const speed = ref<TrainerBattleSpeed>(1)

  function toggleSpeed() {
    speed.value = speed.value === 1
      ? 2
      : 1
  }

  function setQueue(list: Trainer[]) {
    queue.value = list
    currentIndex.value = 0
  }

  function add(trainer: Trainer) {
    queue.value.push(trainer)
  }

  const current = computed(() => queue.value[currentIndex.value] ?? null)
  const isActive = computed(() => Boolean(current.value))

  function next() {
    currentIndex.value += 1
  }

  function reset() {
    queue.value = []
    currentIndex.value = 0
  }

  // init with default trainers
  setQueue(trainersData)

  return {
    queue,
    current,
    isActive,
    next,
    add,
    setQueue,
    reset,
    levelUpHealPercent,
    winHealPercent,
    speed,
    toggleSpeed,
  }
}, {
  persist: {
    pick: ['speed'],
  },
})
