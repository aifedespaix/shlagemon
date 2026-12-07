import { defineStore } from 'pinia'

/** Visibility of the Multi-EXP management modal. */
export const useMultiExpModalStore = defineStore('multiExpModal', () => {
  return createModalStore()
})
