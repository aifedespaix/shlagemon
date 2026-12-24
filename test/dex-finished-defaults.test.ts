import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from 'vue'
import { useDexFinishedStore } from '../src/stores/dexFinished'

const OLD = {
  lineageComplete: true,
  maxLevel: true,
  maxRarity: true,
  needShiny: false,
  needUltra: false,
}

function load(saved?: object) {
  if (saved)
    localStorage.setItem('dexFinished', JSON.stringify(saved))
  const pinia = createPinia().use(piniaPluginPersistedstate)
  createApp({}).use(pinia)
  setActivePinia(pinia)
  return useDexFinishedStore()
}

describe('règles de rangement par défaut', () => {
  beforeEach(() => localStorage.clear())

  it('ne demande que la lignée pour une nouvelle partie', () => {
    const { rules } = load()
    expect([rules.lineageComplete, rules.maxLevel, rules.maxRarity]).toEqual([true, false, false])
  })

  it('met à jour les anciens réglages par défaut', () => {
    const { rules } = load({ rules: OLD })
    expect([rules.lineageComplete, rules.maxLevel, rules.maxRarity]).toEqual([true, false, false])
  })

  it('garde un choix personnalisé', () => {
    const { rules } = load({
      rules: { ...OLD, needShiny: true },
    })
    expect(rules.maxLevel).toBe(true)
  })

  it('ne redécoche pas ce que le joueur a recoché ensuite', () => {
    const { rules } = load({ rules: OLD, defaultsVersion: 1 })
    expect(rules.maxLevel).toBe(true)
  })
})
