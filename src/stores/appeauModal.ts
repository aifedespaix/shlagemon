import { defineStore } from 'pinia'

/** Ouverture de l'étui à appeaux. */
export const useAppeauModalStore = defineStore('appeauModal', () => createModalStore())
