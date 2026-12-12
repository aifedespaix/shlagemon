import type { PcSfxKind } from '~/utils/pcSfx'

/**
 * Plays the sounds of the cybercafé PC and of its games (see `utils/pcSfx`).
 * The same sound is never repeated within 30 ms, so a drag over many cells
 * (Picross) stays a quick rattle instead of a buzz.
 */
export function usePcSfx() {
  const audio = useAudioStore()
  const last = new Map<PcSfxKind, number>()
  function play(kind: PcSfxKind) {
    const now = Date.now()
    if (now - (last.get(kind) ?? 0) < 30)
      return
    last.set(kind, now)
    audio.playSynthSfx(kind)
  }
  return { play }
}
