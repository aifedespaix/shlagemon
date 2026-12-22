import type { DexShlagemon } from '../src/type/shlagemon'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useDexFilterStore } from '../src/stores/dexFilter'
import { useDexFinishedStore } from '../src/stores/dexFinished'
import { useShlagedexStore } from '../src/stores/shlagedex'

describe('favori indépendant de En cours / Terminé', () => {
  let mon: DexShlagemon
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    mon = useShlagedexStore().createShlagemon(carapouffe)
  })

  it('un favori peut être terminé et garde son étoile', () => {
    const finished = useDexFinishedStore()
    finished.toggleFavorite(mon)
    finished.toggle(mon)
    expect(mon.favorite).toBe(true)
    expect(mon.finished).toBe(true)
  })

  it('mettre en favori ne sort pas des terminés', () => {
    const finished = useDexFinishedStore()
    finished.toggle(mon)
    finished.toggleFavorite(mon)
    expect(mon.finished).toBe(true)
  })

  it('l\'ancien dossier « Favoris » devient l\'étoile', () => {
    localStorage.setItem('dexStatus', 'fav')
    const filter = useDexFilterStore()
    expect(filter.status).toBe('all')
    expect(filter.favOnly).toBe(true)
  })
})

describe('règle « évolutions obtenues »', () => {
  it('propose une forme quand toutes les suivantes sont possédées, sans exiger les précédentes', () => {
    localStorage.clear()
    setActivePinia(createPinia())
    const dex = useShlagedexStore()
    const finished = useDexFinishedStore()
    const second = carapouffe.evolution!.base
    const third = second.evolution!.base
    const mid = dex.createShlagemon(second)
    expect(finished.limits.isLineageDone(mid)).toBe(false)
    const last = dex.createShlagemon(third)
    expect(finished.limits.isLineageDone(mid)).toBe(true)
    expect(finished.limits.isLineageDone(last)).toBe(true)
  })
})
