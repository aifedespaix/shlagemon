import type { AnomalySfx } from '~/utils/anomalySfx'
import { Howler } from 'howler'
import { createAnomalySfx } from '~/utils/anomalySfx'

/**
 * Sons synthétisés de la séquence de l'anomalie, soumis au réglage des effets
 * sonores. Sans contexte audio (SSR, tests, effets coupés) toutes les
 * méthodes sont des no-op.
 */
export function useAnomalySfx(): AnomalySfx {
  const audio = useAudioStore()
  const noop = () => {}
  let sfx: AnomalySfx | null = null

  function ready(): AnomalySfx | null {
    if (import.meta.env.SSR || import.meta.env.VITEST || !audio.allows('anomaly'))
      return null
    const ctx = Howler.ctx
    const destination = Howler.masterGain
    if (!ctx || !destination)
      return null
    if (ctx.state === 'suspended')
      ctx.resume().catch(noop)
    sfx ??= createAnomalySfx(ctx, destination, () => audio.sfxVolume)
    return sfx
  }

  return {
    tone: (...args) => ready()?.tone(...args),
    noise: (...args) => ready()?.noise(...args),
    startDrone: freq => ready()?.startDrone(freq),
    riseDrone: (freq, s) => ready()?.riseDrone(freq, s),
    stopDrone: () => sfx?.stopDrone(),
  }
}
