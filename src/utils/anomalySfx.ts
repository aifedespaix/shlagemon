/**
 * Sons de la séquence d'annonce de l'anomalie, synthétisés avec Web Audio
 * (aucun fichier). Le contexte et la destination viennent de Howler, comme
 * les autres effets, pour partager le déblocage mobile et le volume général.
 */
export interface AnomalySfx {
  tone: (freq: number, dur: number, type?: OscillatorType, vol?: number, when?: number, to?: number) => void
  noise: (dur: number, vol?: number, highpass?: number) => void
  startDrone: (freq: number) => void
  riseDrone: (freq: number, seconds: number) => void
  stopDrone: () => void
}

export function createAnomalySfx(ctx: AudioContext, destination: AudioNode, volume: () => number): AnomalySfx {
  let drone: { osc: OscillatorNode, gain: GainNode } | null = null

  function tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, when = 0, to?: number) {
    const t = ctx.currentTime + when
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    if (to)
      osc.frequency.exponentialRampToValueAtTime(to, t + dur)
    gain.gain.setValueAtTime(vol * volume(), t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur)
    osc.connect(gain)
    gain.connect(destination)
    osc.start(t)
    osc.stop(t + dur + 0.05)
  }

  function noise(dur: number, vol = 0.2, highpass = 800) {
    const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length)
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = highpass
    const gain = ctx.createGain()
    gain.gain.value = vol * volume()
    source.connect(filter)
    filter.connect(gain)
    gain.connect(destination)
    source.start()
  }

  function stopDrone() {
    if (!drone)
      return
    const { osc, gain } = drone
    drone = null
    gain.gain.cancelScheduledValues(ctx.currentTime)
    gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4)
    osc.stop(ctx.currentTime + 0.5)
  }

  function startDrone(freq: number) {
    stopDrone()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const lowpass = ctx.createBiquadFilter()
    osc.type = 'sawtooth'
    osc.frequency.value = freq
    lowpass.type = 'lowpass'
    lowpass.frequency.value = 220
    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.06 * volume()), ctx.currentTime + 2)
    osc.connect(lowpass)
    lowpass.connect(gain)
    gain.connect(destination)
    osc.start()
    drone = { osc, gain }
  }

  function riseDrone(freq: number, seconds: number) {
    drone?.osc.frequency.exponentialRampToValueAtTime(freq, ctx.currentTime + seconds)
  }

  return {
    tone,
    noise,
    startDrone,
    riseDrone,
    stopDrone,
  }
}
