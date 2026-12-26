import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useDialogStore } from '../src/stores/dialog'
import { useGameStateStore } from '../src/stores/gameState'

describe('cinématique d\'ouverture', () => {
  beforeEach(() => setActivePinia(createPinia()))

  const next = () => {
    const dialog = useDialogStore()
    return dialog.dialogs.find(d => !dialog.isDone(d.id) && d.condition())?.id
  }

  it('passe avant le choix du starter d\'une nouvelle partie', () => {
    const dialog = useDialogStore()
    expect(next()).toBe('intro')
    dialog.markDone('intro')
    expect(next()).toBe('starter')
  })

  it('ne se montre pas à une partie en cours', () => {
    useGameStateStore().setHasPokemon(true)
    expect(next()).not.toBe('intro')
  })
})
