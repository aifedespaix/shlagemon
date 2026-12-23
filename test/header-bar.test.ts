import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { shlageball } from '../src/data/items/shlageball'
import { useBallStore } from '../src/stores/ball'
import { useBallShopStore } from '../src/stores/ballShop'
import { useDiseaseStore } from '../src/stores/disease'
import { DEFAULT_HEADER_FAVORITES, MAX_HEADER_FAVORITES, useHeaderStatsStore } from '../src/stores/headerStats'
import { useInventoryStore } from '../src/stores/inventory'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { useZoneProgressStore } from '../src/stores/zoneProgress'

beforeEach(() => setActivePinia(createPinia()))

describe('favoris de la barre du haut', () => {
  it('garde l’ordre choisi et refuse un septième favori', () => {
    const prefs = useHeaderStatsStore()
    expect(prefs.favorites).toEqual(DEFAULT_HEADER_FAVORITES)
    expect(prefs.favorites).toHaveLength(MAX_HEADER_FAVORITES)
    expect(prefs.toggle('chips')).toBe(false)
    prefs.toggle('dol')
    expect(prefs.toggle('chips')).toBe(true)
    expect(prefs.favorites.at(-1)).toBe('chips')
    expect(prefs.favorites[0]).toBe('dia')
  })
})

describe('plus de balls', () => {
  it('aucune ball en main quand le stock est vide, puis la ball achetée revient en main', async () => {
    const ball = useBallStore()
    const inventory = useInventoryStore()
    await Promise.resolve()
    expect(ball.current).toBeNull()
    inventory.add(shlageball.id, 3)
    await Promise.resolve()
    await new Promise(resolve => setTimeout(resolve))
    expect(ball.current).toBe(shlageball.id)
  })

  it('propose le village le plus avancé qui vend des balls', () => {
    const dex = useShlagedexStore()
    const progress = useZoneProgressStore()
    const shop = useBallShopStore()
    expect(shop.latestBallVillage).toBeUndefined()
    dex.highestLevel = 45
    for (const id of [
      'plaine-kekette',
      'bois-de-bouffon',
      'chemin-du-slip',
      'ravin-fesse-molle',
      'precipice-nanard',
      'marais-moudugenou',
      'forteresse-petmoalfiak',
    ])
      progress.defeatKing(id as never)
    expect(shop.latestBallVillage?.minLevel).toBe(40)
  })
})

describe('ivre ou malade', () => {
  it('retient les combats du départ pour la barre de la maladie', () => {
    const disease = useDiseaseStore()
    disease.start()
    expect(disease.total).toBe(disease.remaining)
  })
})
