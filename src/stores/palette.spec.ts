import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { DEFAULT_PALETTE } from '~/constants/palette'
import { usePaletteStore } from './palette'

describe('palette store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    delete document.documentElement.dataset.palette
  })

  it('applique la palette par défaut sur <html>', () => {
    usePaletteStore()
    expect(document.documentElement.dataset.palette).toBe(DEFAULT_PALETTE)
  })

  it('reporte le choix sur <html data-palette>', async () => {
    const store = usePaletteStore()
    store.setPalette('violet')
    await nextTick()
    expect(document.documentElement.dataset.palette).toBe('violet')
  })

  it('ignore une palette inconnue', async () => {
    const store = usePaletteStore()
    store.setPalette('inconnue' as never)
    await nextTick()
    expect(store.palette).toBe(DEFAULT_PALETTE)
  })
})
