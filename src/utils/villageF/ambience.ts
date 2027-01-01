/**
 * Son d'ambiance de chaque lieu du Village F : un fond continu et quelques
 * événements au hasard, bien en retrait derrière la musique.
 */
import { note, sweep } from '../synthSfx'

export type VfPlace = 'isle' | 'sea' | 'douane' | 'wall' | 'room' | 'raid' | 'radio'

const between = (a: number, b: number) => a + Math.random() * (b - a)

interface Scene {
  ctx: BaseAudioContext
  /** Bruit filtré en continu ; `swell` le fait enfler à cette fréquence. */
  hum: (type: BiquadFilterType, frequency: number, level: number, swell?: number) => void
  tone: (type: OscillatorType, frequency: number, level: number, lowpass: number) => void
  /** Joue `play` de temps en temps, toutes les `min` à `max` secondes. */
  often: (min: number, max: number, play: (out: AudioNode) => void) => void
}

/** Deux ou trois cris qui retombent. */
function gull({ ctx }: Scene, out: AudioNode) {
  const count = Math.random() < 0.5
    ? 2
    : 3
  for (let i = 0; i < count; i++) {
    note(ctx, out, {
      at: i * 0.24,
      f: between(1300, 1500),
      to: 880,
      d: 0.17,
      wave: 'triangle',
      g: 0.05,
    })
  }
}

function cricket({ ctx }: Scene, out: AudioNode, g = 0.03) {
  for (let i = 0; i < 4; i++) {
    note(ctx, out, {
      at: i * 0.07,
      f: 4300,
      d: 0.04,
      wave: 'sine',
      g,
    })
  }
}

const PLACES: Record<VfPlace, (s: Scene) => void> = {
  isle: (s) => {
    s.hum('lowpass', 500, 0.2, 0.1)
    s.hum('bandpass', 1500, 0.035, 0.13)
    s.often(9, 18, out => gull(s, out))
    // Le gréement de la barque qui tinte.
    s.often(7, 15, out => note(s.ctx, out, {
      at: 0,
      f: between(1900, 2300),
      d: 0.3,
      wave: 'sine',
      g: 0.02,
    }))
  },
  sea: (s) => {
    s.hum('lowpass', 800, 0.3, 0.18)
    s.hum('bandpass', 1800, 0.05, 0.24)
    s.often(1.6, 2.6, out => gull(s, out))
  },
  douane: (s) => {
    s.hum('bandpass', 350, 0.16, 0.07)
    s.tone('sine', 100, 0.03, 400)
    s.tone('sine', 200, 0.012, 400)
    // La file qui grommelle.
    s.often(3, 7, (out) => {
      const mouth = s.ctx.createBiquadFilter()
      mouth.type = 'bandpass'
      mouth.frequency.value = between(380, 620)
      mouth.connect(out)
      const pitch = between(90, 150)
      for (let i = 0; i < 5; i++) {
        note(s.ctx, mouth, {
          at: i * 0.15,
          f: pitch * between(0.9, 1.15),
          d: 0.12,
          wave: 'sawtooth',
          g: 0.05,
        })
      }
    })
    s.often(10, 20, out => sweep(s.ctx, out, 0, 0.05, 700, 250, 0.06))
  },
  wall: (s) => {
    s.hum('lowpass', 250, 0.22, 0.05)
    // Un chien, loin.
    s.often(9, 20, (out) => {
      for (const at of [0, 0.24]) {
        note(s.ctx, out, {
          at,
          f: 430,
          to: 190,
          d: 0.12,
          wave: 'sawtooth',
          g: 0.02,
        })
      }
    })
    s.often(14, 28, out => sweep(s.ctx, out, 0, 3, 200, 480, 0.07, 0.7))
  },
  room: (s) => {
    // Un feu : le souffle, et les bûches qui craquent.
    s.hum('lowpass', 180, 0.14, 0.3)
    s.often(0.12, 0.9, out => sweep(s.ctx, out, 0, 0.012, between(1800, 3600), 1200, between(0.03, 0.12), 0.8))
    s.often(8, 15, out => cricket(s, out, 0.02))
  },
  raid: (s) => {
    s.tone('sawtooth', 55, 0.06, 120)
    s.hum('lowpass', 300, 0.1, 0.06)
    s.often(2.5, 6, out => cricket(s, out))
    // La radio d'un garde.
    s.often(12, 24, out => sweep(s.ctx, out, 0, 0.35, 1800, 2200, 0.04, 4))
  },
  radio: (s) => {
    s.tone('sine', 50, 0.05, 300)
    s.tone('sine', 100, 0.025, 300)
  },
}

/** Quatre secondes de bruit brun en boucle : plus doux à l'oreille que le blanc. */
function brownNoise(ctx: BaseAudioContext): AudioBuffer {
  const length = ctx.sampleRate * 4
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < length; i++) {
    last = last * 0.96 + (Math.random() * 2 - 1) * 0.22
    data[i] = last
  }
  // La fin rejoint le début : la boucle ne claque pas.
  const seam = Math.floor(ctx.sampleRate * 0.1)
  for (let i = 0; i < seam; i++) {
    const at = length - seam + i
    data[at] = data[at] * (1 - i / seam) + data[0] * i / seam
  }
  return buffer
}

/** L'ambiance reste sous les bruitages et la musique. */
const BACKGROUND = 0.4

export function startAmbience(ctx: BaseAudioContext, destination: AudioNode, volume: number, place: VfPlace) {
  const out = ctx.createGain()
  out.gain.value = 0
  out.gain.setTargetAtTime(volume * BACKGROUND, ctx.currentTime, 0.3)
  out.connect(destination)
  const sources: AudioScheduledSourceNode[] = []
  const timers = new Set<ReturnType<typeof setTimeout>>()
  let buffer: AudioBuffer | null = null

  PLACES[place]({
    ctx,
    hum(type, frequency, level, swell = 0) {
      buffer ??= brownNoise(ctx)
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = type
      filter.frequency.value = frequency
      const gain = ctx.createGain()
      gain.gain.value = level
      source.connect(filter).connect(gain).connect(out)
      source.start(0, Math.random() * 3)
      sources.push(source)
      if (swell) {
        const lfo = ctx.createOscillator()
        const depth = ctx.createGain()
        lfo.frequency.value = swell
        depth.gain.value = level * 0.6
        lfo.connect(depth).connect(gain.gain)
        lfo.start()
        sources.push(lfo)
      }
    },
    tone(type, frequency, level, lowpass) {
      const osc = ctx.createOscillator()
      const filter = ctx.createBiquadFilter()
      const gain = ctx.createGain()
      osc.type = type
      osc.frequency.value = frequency
      filter.type = 'lowpass'
      filter.frequency.value = lowpass
      gain.gain.value = level
      osc.connect(filter).connect(gain).connect(out)
      osc.start()
      sources.push(osc)
    },
    often(min, max, play) {
      const again = () => {
        const timer = setTimeout(() => {
          timers.delete(timer)
          if (ctx.state === 'running')
            play(out)
          again()
        }, between(min, max) * 1000)
        timers.add(timer)
      }
      again()
    },
  })

  return {
    setVolume(value: number) {
      out.gain.setTargetAtTime(value * BACKGROUND, ctx.currentTime, 0.1)
    },
    /** S'éteint en fondu, puis libère tout. */
    stop() {
      timers.forEach(clearTimeout)
      timers.clear()
      out.gain.cancelScheduledValues(ctx.currentTime)
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.1)
      for (const source of sources) source.stop(ctx.currentTime + 0.5)
      setTimeout(() => out.disconnect(), 600)
    },
  }
}
