import { defineStore } from 'pinia'

/** Visibility of the « Potions actives » modal (opened from the inventory or from a notification). */
export const useBoostModalStore = defineStore('boostModal', () => {
  return createModalStore()
})
