import type { PaletteId } from '~/constants/palette'
import { defineStore } from 'pinia'
import { DEFAULT_PALETTE, isPaletteId } from '~/constants/palette'

/**
 * Palette de couleur de marque choisie par le joueur. Elle est reportée sur
 * `<html data-palette>` : les variables CSS `--brand-*` suivent, donc toute
 * l'interface change sans recalcul côté composants.
 */
export const usePaletteStore = defineStore('palette', () => {
  const palette = ref<PaletteId>(DEFAULT_PALETTE)

  /** Ignore une valeur inconnue (sauvegarde ancienne ou modifiée à la main). */
  function setPalette(value: PaletteId) {
    palette.value = isPaletteId(value)
      ? value
      : DEFAULT_PALETTE
  }

  function apply(id: PaletteId) {
    if (typeof document === 'undefined')
      return
    const safe = isPaletteId(id)
      ? id
      : DEFAULT_PALETTE
    document.documentElement.dataset.palette = safe
  }

  watch(palette, apply, { immediate: true })

  return { palette, setPalette }
}, {
  persist: true,
})
