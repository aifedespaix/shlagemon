import { audioContext, midi } from '~/utils/celebrationSound'

/**
 * Partition (Web Audio, aucun fichier) de la transformation ultra shiny, calée
 * sur la timeline de `laboratory/UltraScene.vue` : calme, montée (nappe qui
 * s'ouvre, battements qui s'accélèrent, arpège qui grimpe), silence, révélation.
 * Tout est planifié d'un coup sur un bus unique qu'on peut couper (« Passer »).
 */
export const ULTRA_TIMELINE = {
  build: 1.2,
  gather: 4.6,
  reveal: 5.6,
} as const

export interface UltraScore {
  stop: () => void
}

const ROOT = 62 // ré
const PENTA = [0, 2, 4, 7, 9]

export function startUltraScore(): UltraScore {
  const audio = useAudioStore()
  const a = audio.allows('shiny')
    ? audioContext()
    : null
  if (!a) {
    return {
      stop() {},
    }
  }
  const t0 = a.currentTime + 0.05
  const vol = audio.sfxVolume * 1.3
  const bus = a.createGain()
  bus.gain.value = vol
  bus.connect(a.destination)
  // Écho aigu pour faire scintiller les notes.
  const echoIn = a.createGain()
  const echo = a.createDelay(1)
  const fb = a.createGain()
  const damp = a.createBiquadFilter()
  echo.delayTime.value = 0.27
  fb.gain.value = 0.38
  damp.type = 'lowpass'
  damp.frequency.value = 3800
  echoIn.connect(echo)
  echo.connect(damp)
  damp.connect(fb)
  fb.connect(echo)
  damp.connect(bus)

  const noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate)
  const nd = noiseBuf.getChannelData(0)
  for (let i = 0; i < nd.length; i++)
    nd[i] = Math.random() * 2 - 1

  function note(freq: number, at: number, dur: number, type: OscillatorType, gain: number, opts: { to?: number, send?: number, attack?: number } = {}) {
    const o = a!.createOscillator()
    const g = a!.createGain()
    const s = t0 + at
    const atk = opts.attack ?? 0.012
    o.type = type
    o.frequency.setValueAtTime(freq, s)
    if (opts.to)
      o.frequency.exponentialRampToValueAtTime(opts.to, s + dur)
    g.gain.setValueAtTime(0.0001, s)
    g.gain.linearRampToValueAtTime(gain, s + atk)
    g.gain.exponentialRampToValueAtTime(0.0001, s + dur)
    o.connect(g)
    g.connect(bus)
    if (opts.send) {
      const sg = a!.createGain()
      sg.gain.value = opts.send
      g.connect(sg)
      sg.connect(echoIn)
    }
    o.start(s)
    o.stop(s + dur + 0.05)
  }

  function noise(at: number, dur: number, from: number, to: number, gain: number, type: BiquadFilterType = 'bandpass') {
    const src = a!.createBufferSource()
    const f = a!.createBiquadFilter()
    const g = a!.createGain()
    const s = t0 + at
    src.buffer = noiseBuf
    f.type = type
    f.frequency.setValueAtTime(from, s)
    f.frequency.exponentialRampToValueAtTime(to, s + dur)
    f.Q.value = 1.2
    g.gain.setValueAtTime(0.0001, s)
    g.gain.linearRampToValueAtTime(gain, s + dur * 0.85)
    g.gain.exponentialRampToValueAtTime(0.0001, s + dur)
    src.connect(f)
    f.connect(g)
    g.connect(bus)
    src.start(s)
    src.stop(s + dur + 0.05)
  }

  const { build, gather, reveal } = ULTRA_TIMELINE

  // Nappe : deux scies désaccordées dont le filtre s'ouvre, coupée net au rassemblement.
  ;[0, 7, 12].forEach((o, i) => {
    const osc = a.createOscillator()
    const f = a.createBiquadFilter()
    const g = a.createGain()
    osc.type = 'sawtooth'
    osc.frequency.value = midi(ROOT - 24 + o)
    osc.detune.value = (i - 1) * 9
    f.type = 'lowpass'
    f.frequency.setValueAtTime(160, t0)
    f.frequency.exponentialRampToValueAtTime(3200, t0 + gather)
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.linearRampToValueAtTime(0.045, t0 + build + 1.5)
    g.gain.linearRampToValueAtTime(0.09, t0 + gather)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + gather + 0.12)
    osc.connect(f)
    f.connect(g)
    g.connect(bus)
    osc.start(t0)
    osc.stop(t0 + gather + 0.2)
  })

  // Battements de cœur de plus en plus rapprochés et forts.
  let at = build
  let gap = 0.95
  while (at < gather) {
    const k = (at - build) / (gather - build)
    note(78, at, 0.16, 'sine', 0.12 + 0.28 * k, { to: 40 })
    note(78, at + gap * 0.28, 0.12, 'sine', 0.07 + 0.2 * k, { to: 40 })
    at += gap
    gap = Math.max(0.2, gap * 0.82)
  }

  // Arpège pentatonique qui accélère et monte, avec écho.
  at = build + 0.6
  let step = 0.34
  let n = 0
  while (at < gather - 0.1) {
    const k = (at - build) / (gather - build)
    const deg = PENTA[n % 5]! + Math.floor(n / 5) * 12
    note(midi(ROOT + 12 + deg), at, 0.5, 'triangle', 0.05 + 0.05 * k, { send: 0.55 })
    at += step
    step = Math.max(0.055, step * 0.93)
    n++
  }

  noise(build + 1.6, gather - build - 1.6, 600, 9000, 0.1, 'highpass')

  // Silence, puis révélation : coup sourd, souffle, accord plein, glissando arc-en-ciel, scintillements.
  note(58, reveal, 1.4, 'sine', 0.5, { to: 28 })
  noise(reveal, 1.1, 5000, 300, 0.22, 'lowpass')
  ;[0, 4, 7, 11, 14].forEach((o, i) => {
    note(midi(ROOT + o), reveal + i * 0.04, 4.2, 'triangle', 0.1, { attack: 0.05, send: 0.3 })
    note(midi(ROOT + 12 + o), reveal + 0.08 + i * 0.04, 4.2, 'sine', 0.07, { attack: 0.08, send: 0.4 })
  })
  for (let i = 0; i < 18; i++) {
    const deg = PENTA[i % 5]! + Math.floor(i / 5) * 12
    note(midi(ROOT + 24 + deg), reveal + 0.1 + i * 0.055, 0.7, 'sine', 0.07, { send: 0.6 })
  }
  for (let i = 0; i < 14; i++) {
    const deg = PENTA[(i * 3) % 5]! + 12 * (1 + (i % 3))
    note(midi(ROOT + 36 + deg), reveal + 1.3 + i * 0.28 + (i % 2) * 0.07, 0.6, 'sine', 0.035, { send: 0.7 })
  }

  let stopped = false
  return {
    stop() {
      if (stopped)
        return
      stopped = true
      const now = a.currentTime
      bus.gain.cancelScheduledValues(now)
      bus.gain.setValueAtTime(bus.gain.value, now)
      bus.gain.linearRampToValueAtTime(0.0001, now + 0.35)
    },
  }
}
