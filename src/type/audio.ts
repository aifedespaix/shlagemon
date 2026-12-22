import type { SoundCategory } from '~/data/soundCategories'

export interface AudioSettings {
  musicVolume: number
  sfxVolume: number
  isMusicEnabled: boolean
  isSfxEnabled: boolean
  /** Effect categories the player does not want to hear. */
  mutedCategories: SoundCategory[]
}
