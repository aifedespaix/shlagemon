import { Howler } from 'howler'
import { onScopeDispose } from 'vue'

/**
 * Lecture d'un morceau de la boîte avec une horloge précise (Web Audio) : les
 * flèches se règlent sur `position()`, qui suit ce que le joueur entend.
 */
export function useClubPlayer() {
  const audio = useAudioStore()
  const buffers = new Map<string, Promise<AudioBuffer>>()
  let source: AudioBufferSourceNode | null = null
  let gain: GainNode | null = null
  let startedAt = 0
  let autoSuspend: boolean | null = null

  function context(): AudioContext | null {
    if (!Howler.ctx)
      Howler.volume(Howler.volume()) // Howler ne crée son contexte qu'à la première utilisation.
    return (Howler.ctx as AudioContext | undefined) ?? null
  }

  const level = computed(() => audio.isMusicEnabled
    ? Math.min(1, audio.musicVolume * 1.4)
    : 0)

  function load(url: string): Promise<AudioBuffer> {
    let buffer = buffers.get(url)
    if (!buffer) {
      buffer = fetch(url)
        .then((r) => {
          if (!r.ok)
            throw new Error(`${url}: ${r.status}`)
          return r.arrayBuffer()
        })
        .then(data => context()!.decodeAudioData(data))
      // Un échec (réseau coupé) ne doit pas rester en mémoire.
      buffer.catch(() => buffers.delete(url))
      buffers.set(url, buffer)
    }
    return buffer
  }

  /** Lance le morceau à `from` ms, précédé de `leadMs` de silence (décompte). */
  async function play(url: string, from = 0, leadMs = 0, loop = false): Promise<void> {
    const ctx = context()
    if (!ctx)
      throw new Error('no audio context')
    if (autoSuspend === null) {
      autoSuspend = Howler.autoSuspend
      // Sans cela Howler coupe le contexte au bout de 30 s sans son à lui.
      Howler.autoSuspend = false
    }
    if (ctx.state !== 'running')
      await ctx.resume()
    const buffer = await load(url)
    stop()
    const node = ctx.createBufferSource()
    node.buffer = buffer
    node.loop = loop
    gain = ctx.createGain()
    gain.gain.value = level.value
    node.connect(gain).connect(Howler.masterGain ?? ctx.destination)
    const when = ctx.currentTime + 0.05 + leadMs / 1000
    node.start(when, from / 1000)
    startedAt = when - from / 1000
    source = node
  }

  /** Instant du morceau (ms) entendu maintenant ; négatif pendant le décompte. */
  function position(): number {
    const ctx = context()
    if (!ctx || !source)
      return 0
    const latency = (ctx.outputLatency || ctx.baseLatency || 0)
    return (ctx.currentTime - latency - startedAt) * 1000
  }

  function stop() {
    if (source) {
      try {
        source.stop()
      }
      catch {}
      source.disconnect()
      source = null
    }
    gain?.disconnect()
    gain = null
  }

  watch(level, (value) => {
    if (gain)
      gain.gain.value = value
  })

  onScopeDispose(() => {
    stop()
    buffers.clear()
    if (autoSuspend !== null)
      Howler.autoSuspend = autoSuspend
  })

  return { load, play, stop, position }
}
