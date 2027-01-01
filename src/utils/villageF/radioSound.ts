/** Son de la radio : souffle doux, voix marmonnée, jingle de pub, accord quand on capte. */
export interface RadioSoundState {
  /** Netteté de la réception, de 0 à 1. */
  quality: number
  /** Écart entre les deux ondes. */
  off: number
  jam: boolean
  decoy: boolean
}

const VOWELS = [380, 520, 700, 950, 1200]
const JINGLE = [523, 659, 784, 659, 880, 784, 659, 523]
const between = (a: number, b: number) => a + Math.random() * (b - a)

export function createRadioSound(ctx: AudioContext, destination: AudioNode, volume: number, pitch: number) {
  const out = ctx.createGain()
  out.gain.value = volume
  out.connect(destination)

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const source = ctx.createBufferSource()
  source.buffer = noise
  source.loop = true
  const low = ctx.createBiquadFilter()
  low.type = 'lowpass'
  const hiss = ctx.createGain()
  hiss.gain.value = 0
  source.connect(low).connect(hiss).connect(out)
  source.start()

  const oscillators: OscillatorNode[] = []
  function voiceOf(type: OscillatorType, frequency: number, target: AudioNode = out) {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = frequency
    gain.gain.value = 0
    osc.connect(gain).connect(target)
    osc.start()
    oscillators.push(osc)
    return { osc, gain }
  }
  // La voix passe par une « bouche » dont la forme change à chaque syllabe.
  const mouth = ctx.createBiquadFilter()
  mouth.type = 'bandpass'
  mouth.Q.value = 3
  mouth.connect(out)
  const voice = voiceOf('sawtooth', pitch, mouth)
  const ad = voiceOf('triangle', 523)
  const chord = [220, 277.2, 329.6, 440].map(f => voiceOf('sine', f))
  let nextSyllable = 0

  function set(param: AudioParam, value: number, smoothing = 0.08) {
    param.setTargetAtTime(value, ctx.currentTime, smoothing)
  }

  return {
    update({ quality, off, jam, decoy }: RadioSoundState) {
      const now = ctx.currentTime
      set(low.frequency, jam
        ? 400
        : 500 + off * 1800)
      set(hiss.gain, jam
        ? 0.14
        : decoy
          ? 0.02
          : 0.015 + 0.07 * (1 - quality))
      if (now > nextSyllable) {
        nextSyllable = now + between(0.11, 0.24)
        const near = Math.max(0, 1 - off / 0.4)
        const speaks = !decoy && !jam && Math.random() > 0.22
        set(voice.osc.frequency, pitch * between(0.85, 1.3), 0.03)
        set(mouth.frequency, VOWELS[Math.floor(Math.random() * VOWELS.length)], 0.03)
        set(voice.gain.gain, speaks
          ? near * (0.12 + 0.3 * quality)
          : 0, 0.025)
      }
      set(ad.osc.frequency, JINGLE[Math.floor(now * 5) % JINGLE.length], 0.02)
      set(ad.gain.gain, decoy ? 0.07 : 0, 0.03)
      chord.forEach((c, i) => set(c.gain.gain, !decoy && quality > 0.55 + i * 0.1
        ? 0.025
        : 0, 0.4))
    },
    stop() {
      // Un fondu très court : couper net claque dans le haut-parleur.
      set(out.gain, 0, 0.02)
      const end = ctx.currentTime + 0.12
      source.stop(end)
      oscillators.forEach(o => o.stop(end))
      setTimeout(() => out.disconnect(), 200)
    },
  }
}
