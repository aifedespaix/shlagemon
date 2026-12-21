/**
 * Sons du labo, synthétisés en couches (FM, bruit filtré, sub, réverbération) pour
 * une ambiance de bataille spatiale. Aucun fichier à charger : tout est calculé
 * dans le contexte audio du jeu, comme `synthSfx`.
 */

export type LabSfxKind
  = | 'labShot'
    | 'labBoom'
    | 'labGold'
    | 'labRelic'
    | 'labChain'
    | 'labFrenzyOn'
    | 'labFrenzyOff'
    | 'labPower'
    | 'labAlert'
    | 'labRiser'
    | 'labWhoosh'
    | 'labNukeArm'
    | 'labNukeFire'
    | 'labNuke'
    | 'labHoleStart'
    | 'labHoleEnd'
    | 'labBossHit'
    | 'labSegment'
    | 'labBossDie'
    | 'labWin'
    | 'labLock'
    | 'labLocked'
    | 'labRadio'
    | 'labAlarm'
    | 'labFlyby'
    | 'labHum'

export interface LabSfxOptions {
  /** Placement stéréo de -1 (gauche) à 1 (droite). */
  pan?: number
  /** Puissance de l'explosion (1 petite, 6 énorme) ou palier de chaîne pour `labChain`. */
  power?: number
}

interface Engine {
  ctx: BaseAudioContext
  out: GainNode
  reverb: GainNode
  noise: AudioBuffer
}

const engines = new WeakMap<BaseAudioContext, Engine>()
const rnd = (a: number, b: number) => a + Math.random() * (b - a)

function engine(ctx: BaseAudioContext, destination: AudioNode): Engine {
  const cached = engines.get(ctx)
  if (cached)
    return cached
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -16
  limiter.knee.value = 18
  limiter.ratio.value = 6
  limiter.attack.value = 0.003
  limiter.release.value = 0.25
  limiter.connect(destination)
  const out = ctx.createGain()
  out.connect(limiter)
  const length = Math.floor(ctx.sampleRate * 2.8)
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const data = impulse.getChannelData(c)
    for (let i = 0; i < length; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2.6
  }
  const convolver = ctx.createConvolver()
  convolver.buffer = impulse
  const reverb = ctx.createGain()
  const wet = ctx.createGain()
  wet.gain.value = 0.6
  reverb.connect(convolver)
  convolver.connect(wet)
  wet.connect(out)
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const nd = noise.getChannelData(0)
  for (let i = 0; i < nd.length; i++)
    nd[i] = Math.random() * 2 - 1
  const created = { ctx, out, reverb, noise }
  engines.set(ctx, created)
  return created
}

interface RouteOptions { pan?: number, panEnd?: number | null, rev?: number, t?: number, dur?: number }

function route(e: Engine, node: AudioNode, o: RouteOptions = {}) {
  const { pan = 0, panEnd = null, rev = 0.2, t = e.ctx.currentTime, dur = 1 } = o
  const panner = e.ctx.createStereoPanner()
  panner.pan.setValueAtTime(pan, t)
  if (panEnd !== null)
    panner.pan.linearRampToValueAtTime(panEnd, t + dur)
  node.connect(panner)
  panner.connect(e.out)
  const send = e.ctx.createGain()
  send.gain.value = rev
  panner.connect(send)
  send.connect(e.reverb)
}

interface NoiseOptions extends RouteOptions { type?: BiquadFilterType, f0?: number, f1?: number | null, q?: number, vol?: number, attack?: number }

function noise(e: Engine, v: number, t: number, dur: number, o: NoiseOptions = {}) {
  const { type = 'lowpass', f0 = 2000, f1 = null, q = 0.7, vol = 0.2, attack = 0.002 } = o
  const source = e.ctx.createBufferSource()
  source.buffer = e.noise
  source.loop = true
  const filter = e.ctx.createBiquadFilter()
  filter.type = type
  filter.Q.value = q
  filter.frequency.setValueAtTime(f0, t)
  if (f1)
    filter.frequency.exponentialRampToValueAtTime(f1, t + dur)
  const gain = e.ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * v), t + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  source.connect(filter)
  filter.connect(gain)
  route(e, gain, { ...o, t, dur })
  source.start(t, Math.random() * 2)
  source.stop(t + dur + 0.05)
}

interface OscOptions extends RouteOptions {
  type?: OscillatorType
  f0?: number
  f1?: number | null
  vol?: number
  attack?: number
  detune?: number
  hold?: number
  filter?: { type?: BiquadFilterType, f0: number, f1?: number, q?: number, d?: number }
}

function osc(e: Engine, v: number, t: number, dur: number, o: OscOptions = {}) {
  const { type = 'sine', f0 = 440, f1 = null, vol = 0.1, attack = 0.003, detune = 0, hold = 0, filter } = o
  const node = e.ctx.createOscillator()
  node.type = type
  node.detune.value = detune
  node.frequency.setValueAtTime(f0, t)
  if (f1)
    node.frequency.exponentialRampToValueAtTime(f1, t + dur)
  const gain = e.ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * v), t + attack)
  if (hold)
    gain.gain.setValueAtTime(vol * v, t + hold)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  let last: AudioNode = node
  if (filter) {
    const f = e.ctx.createBiquadFilter()
    f.type = filter.type ?? 'lowpass'
    f.Q.value = filter.q ?? 1
    f.frequency.setValueAtTime(filter.f0, t)
    if (filter.f1)
      f.frequency.exponentialRampToValueAtTime(filter.f1, t + (filter.d ?? dur))
    node.connect(f)
    last = f
  }
  last.connect(gain)
  route(e, gain, { ...o, t, dur })
  node.start(t)
  node.stop(t + dur + 0.05)
}

function fm(e: Engine, v: number, t: number, dur: number, o: { fc: number, fmod: number, idx0: number, f1?: number, vol: number } & RouteOptions) {
  const carrier = e.ctx.createOscillator()
  const mod = e.ctx.createOscillator()
  const depth = e.ctx.createGain()
  mod.frequency.value = o.fmod
  depth.gain.setValueAtTime(o.idx0, t)
  depth.gain.exponentialRampToValueAtTime(8, t + dur)
  mod.connect(depth)
  depth.connect(carrier.frequency)
  carrier.frequency.setValueAtTime(o.fc, t)
  if (o.f1)
    carrier.frequency.exponentialRampToValueAtTime(o.f1, t + dur)
  const gain = e.ctx.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol * v), t + 0.004)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  carrier.connect(gain)
  route(e, gain, { ...o, t, dur })
  carrier.start(t)
  mod.start(t)
  carrier.stop(t + dur + 0.05)
  mod.stop(t + dur + 0.05)
}

function bell(e: Engine, v: number, t: number, base: number, ratios: number[], dur: number, vol: number, pan = 0, rev = 0.6) {
  ratios.forEach((r, i) => osc(e, v, t + i * 0.004, dur / (1 + i * 0.35), {
    f0: base * r,
    vol: vol / (1 + i * 0.5),
    attack: 0.002,
    pan,
    rev,
  }))
}

const gong = (e: Engine, v: number, t: number, base: number, dur: number, vol: number, pan = 0) => bell(e, v, t, base, [1, 2.01, 2.76, 4.2, 5.43, 6.8], dur, vol, pan, 0.7)

function explode(e: Engine, v: number, power: number, delay = 0, pan = rnd(-0.35, 0.35), gain = 1) {
  const t = e.ctx.currentTime + delay
  const d = 0.8 + power * 0.28
  noise(e, v, t, d, {
    f0: 3400,
    f1: 150,
    vol: 0.36 * gain,
    attack: 0.005,
    pan,
    rev: 0.45,
  })
  noise(e, v, t, 0.14, {
    type: 'highpass',
    f0: 2600,
    vol: 0.3 * gain,
    pan,
    rev: 0.25,
  })
  noise(e, v, t, d * 1.4, {
    f0: 700,
    f1: 70,
    vol: 0.22 * gain,
    attack: 0.02,
    pan,
    rev: 0.6,
  })
  osc(e, v, t, 1 + power * 0.12, {
    f0: 78,
    f1: 22,
    vol: 0.55 * gain,
    pan,
    rev: 0.3,
  })
  osc(e, v, t + 0.02, 0.5, {
    type: 'triangle',
    f0: 190,
    f1: 45,
    vol: 0.2 * gain,
    pan,
    rev: 0.2,
  })
  const sparks = 7 + Math.round(power * 3)
  for (let i = 0; i < sparks; i++) {
    noise(e, v, t + rnd(0.06, d * 0.9), 0.035, {
      type: 'bandpass',
      f0: rnd(1200, 5200),
      q: 2,
      vol: rnd(0.05, 0.13) * gain,
      pan: pan + rnd(-0.3, 0.3),
      rev: 0.35,
    })
  }
}

function shot(e: Engine, v: number, pan: number) {
  const t = e.ctx.currentTime
  const k = rnd(0.94, 1.07)
  osc(e, v, t, 0.24, {
    type: 'sawtooth',
    f0: 2700 * k,
    f1: 130 * k,
    vol: 0.15,
    pan,
    rev: 0.25,
    filter: {
      type: 'bandpass',
      f0: 3800,
      f1: 480,
      q: 2.2,
      d: 0.22,
    },
  })
  fm(e, v, t, 0.2, {
    fc: 1900 * k,
    fmod: 740 * k,
    idx0: 950,
    f1: 240 * k,
    vol: 0.1,
    pan,
    rev: 0.3,
  })
  osc(e, v, t, 0.14, {
    f0: 95,
    f1: 42,
    vol: 0.24,
    pan,
    rev: 0.1,
  })
  noise(e, v, t, 0.04, {
    type: 'highpass',
    f0: 6500,
    vol: 0.14,
    pan,
    rev: 0.05,
  })
}

function riser(e: Engine, v: number, dur = 1.4, gain = 1) {
  const t = e.ctx.currentTime
  noise(e, v, t, dur, {
    type: 'bandpass',
    f0: 250,
    f1: 5200,
    q: 1.5,
    vol: 0.22 * gain,
    attack: dur * 0.8,
    rev: 0.5,
  })
  osc(e, v, t, dur, {
    type: 'sawtooth',
    f0: 90,
    f1: 520,
    vol: 0.06 * gain,
    attack: dur * 0.85,
    rev: 0.4,
    filter: { f0: 300, f1: 3500, q: 2, d: dur },
  })
  noise(e, v, t + dur, 0.5, {
    f0: 4000,
    f1: 200,
    vol: 0.2 * gain,
    rev: 0.7,
  })
}

function whoosh(e: Engine, v: number, pan0 = -0.8, pan1 = 0.8, dur = 0.9, gain = 1) {
  noise(e, v, e.ctx.currentTime, dur, {
    type: 'bandpass',
    f0: 300,
    f1: 2600,
    q: 1,
    vol: 0.16 * gain,
    attack: dur * 0.45,
    pan: pan0,
    panEnd: pan1,
    rev: 0.3,
    dur,
  })
}

function braam(e: Engine, v: number) {
  const t = e.ctx.currentTime
  for (const [f, dt] of [
    [55, 0],
    [55.5, 0],
    [82.4, 0.02],
    [110, 0],
    [110.7, 0.01],
  ]) {
    osc(e, v, t + dt, 2.8, {
      type: 'sawtooth',
      f0: f,
      vol: 0.07,
      attack: 0.04,
      rev: 0.6,
      hold: 0.35,
      filter: { f0: 180, f1: 1700, q: 3, d: 0.5 },
    })
  }
  osc(e, v, t, 2.6, {
    f0: 41,
    vol: 0.3,
    attack: 0.03,
    rev: 0.3,
  })
  noise(e, v, t, 0.5, {
    f0: 5000,
    f1: 300,
    vol: 0.22,
    rev: 0.6,
  })
}

const PLAYERS: Record<LabSfxKind, (e: Engine, v: number, o: LabSfxOptions) => void> = {
  labShot: (e, v, o) => shot(e, v, o.pan ?? 0),
  labBoom: (e, v, o) => explode(e, v, o.power ?? 1),
  labGold: (e, v) => {
    explode(e, v, 2.6)
    const t = e.ctx.currentTime
    bell(e, v, t + 0.05, 1318, [1, 1.5, 2.01, 2.51, 3.02], 1.6, 0.08, 0, 0.8)
    bell(e, v, t + 0.22, 1760, [1, 2.01, 3.02], 1.3, 0.05, 0.3, 0.8)
  },
  labRelic: (e, v) => {
    explode(e, v, 3)
    const t = e.ctx.currentTime
    gong(e, v, t, 98, 3, 0.12)
    osc(e, v, t, 1.2, {
      type: 'sawtooth',
      f0: 60,
      f1: 240,
      vol: 0.06,
      rev: 0.6,
      filter: { f0: 300, f1: 2500, d: 1 },
    })
  },
  labChain: (e, v, o) => {
    const scale = [0, 2, 4, 7, 9, 12, 14, 16]
    const midi = 72 + scale[Math.min(scale.length - 1, Math.max(0, Math.floor(((o.power ?? 1) - 1) * 1.6)))]
    osc(e, v, e.ctx.currentTime, 0.22, {
      type: 'triangle',
      f0: 440 * 2 ** ((midi - 69) / 12),
      vol: 0.03,
      rev: 0.45,
      filter: { f0: 3200 },
    })
  },
  labFrenzyOn: (e, v) => {
    const t = e.ctx.currentTime
    riser(e, v, 0.7, 0.9)
    osc(e, v, t + 0.5, 1.2, {
      type: 'sawtooth',
      f0: 110,
      vol: 0.1,
      rev: 0.5,
      filter: { f0: 600, f1: 3000, d: 0.6 },
    })
    osc(e, v, t + 0.5, 1.2, { f0: 55, vol: 0.3 })
  },
  labFrenzyOff: (e, v) => osc(e, v, e.ctx.currentTime, 0.7, {
    type: 'sawtooth',
    f0: 700,
    f1: 50,
    vol: 0.08,
    rev: 0.5,
    filter: { f0: 3000, f1: 150, d: 0.6 },
  }),
  labPower: (e, v) => {
    const t = e.ctx.currentTime
    riser(e, v, 0.5, 0.7)
    osc(e, v, t, 0.5, {
      type: 'sawtooth',
      f0: 220,
      f1: 1760,
      vol: 0.05,
      rev: 0.5,
      attack: 0.3,
      filter: { f0: 500, f1: 5000, q: 2, d: 0.5 },
    })
    bell(e, v, t + 0.45, 1568, [1, 2.01, 3.02], 1.2, 0.07, 0, 0.8)
  },
  labAlert: (e, v) => braam(e, v),
  labRiser: (e, v) => riser(e, v),
  labWhoosh: (e, v, o) => {
    whoosh(e, v, o.pan ?? -0.8, -(o.pan ?? -0.8))
    whoosh(e, v, -(o.pan ?? -0.8) * 1.1, o.pan ?? -0.8, 0.8, 0.7)
  },
  labNukeArm: (e, v) => {
    riser(e, v, 0.6, 0.7)
    osc(e, v, e.ctx.currentTime + 0.5, 1, {
      type: 'sawtooth',
      f0: 70,
      f1: 140,
      vol: 0.1,
      rev: 0.5,
      filter: { f0: 300, f1: 1800, d: 0.8 },
    })
  },
  labNukeFire: (e, v) => {
    const t = e.ctx.currentTime
    osc(e, v, t, 0.7, {
      type: 'sawtooth',
      f0: 900,
      f1: 60,
      vol: 0.14,
      rev: 0.4,
      filter: {
        type: 'lowpass',
        f0: 4000,
        f1: 200,
        q: 2,
        d: 0.6,
      },
    })
    osc(e, v, t, 0.5, { f0: 70, f1: 30, vol: 0.4 })
    whoosh(e, v, 0, 0, 0.6, 1.2)
  },
  labNuke: (e, v, o) => {
    const dir = o.pan ?? 1
    const t = e.ctx.currentTime
    noise(e, v, t, 0.22, {
      type: 'highpass',
      f0: 3000,
      vol: 0.45,
      rev: 0.4,
    })
    osc(e, v, t, 4.2, { f0: 62, f1: 17, vol: 0.95, rev: 0.15 })
    noise(e, v, t, 3.4, {
      f0: 2600,
      f1: 55,
      vol: 0.5,
      attack: 0.01,
      rev: 0.7,
    })
    noise(e, v, t + 0.1, 5, {
      f0: 520,
      f1: 38,
      vol: 0.4,
      attack: 0.35,
      rev: 0.85,
    })
    osc(e, v, t + 0.2, 4, {
      type: 'sawtooth',
      f0: 46,
      f1: 28,
      vol: 0.15,
      attack: 0.5,
      rev: 0.5,
      filter: { f0: 180, f1: 50, d: 3.5 },
    })
    gong(e, v, t, 49, 5.5, 0.16)
    gong(e, v, t + 0.3, 73, 4, 0.08, dir * 0.3)
    for (let i = 0; i < 20; i++) {
      noise(e, v, t + rnd(0.3, 2.8), 0.05, {
        type: 'bandpass',
        f0: rnd(900, 5000),
        q: 2,
        vol: rnd(0.04, 0.12),
        pan: rnd(-0.8, 0.8),
        rev: 0.5,
      })
    }
    noise(e, v, t + 0.15, 2.2, {
      type: 'bandpass',
      f0: 250,
      f1: 3200,
      q: 0.8,
      vol: 0.28,
      attack: 0.6,
      pan: -dir * 0.9,
      panEnd: dir * 0.9,
      rev: 0.4,
      dur: 2.2,
    })
  },
  labHoleStart: (e, v) => {
    const t = e.ctx.currentTime
    osc(e, v, t, 6, {
      f0: 38,
      f1: 120,
      vol: 0.3,
      attack: 0.6,
      rev: 0.4,
    })
    osc(e, v, t, 6, {
      type: 'sawtooth',
      f0: 55,
      f1: 210,
      vol: 0.08,
      attack: 0.8,
      rev: 0.5,
      filter: { f0: 120, f1: 1400, q: 3, d: 6 },
    })
    noise(e, v, t, 6, {
      type: 'bandpass',
      f0: 180,
      f1: 2400,
      q: 4,
      vol: 0.14,
      attack: 1.2,
      rev: 0.6,
      pan: -0.6,
      panEnd: 0.6,
      dur: 6,
    })
    riser(e, v, 0.8, 0.6)
  },
  labHoleEnd: (e, v) => {
    const t = e.ctx.currentTime
    osc(e, v, t, 0.7, {
      type: 'sawtooth',
      f0: 900,
      f1: 36,
      vol: 0.12,
      rev: 0.5,
      filter: { f0: 3000, f1: 120, d: 0.6 },
    })
    osc(e, v, t + 0.45, 1.6, { f0: 70, f1: 20, vol: 0.7 })
    noise(e, v, t + 0.45, 1.8, {
      f0: 1800,
      f1: 80,
      vol: 0.35,
      rev: 0.7,
    })
    explode(e, v, 4, 0.5)
  },
  labBossHit: (e, v) => {
    const t = e.ctx.currentTime
    bell(e, v, t, rnd(380, 460), [1, 2.76, 5.4, 8.9], 0.7, 0.09, rnd(-0.3, 0.3), 0.5)
    noise(e, v, t, 0.12, { type: 'highpass', f0: 3000, vol: 0.16 })
    osc(e, v, t, 0.18, { f0: 120, f1: 50, vol: 0.22 })
  },
  labSegment: (e, v) => {
    explode(e, v, 3.2)
    const t = e.ctx.currentTime
    osc(e, v, t, 1.4, {
      type: 'sawtooth',
      f0: 180,
      f1: 38,
      vol: 0.12,
      rev: 0.5,
      filter: {
        type: 'lowpass',
        f0: 1400,
        f1: 120,
        q: 4,
        d: 1.3,
      },
    })
    gong(e, v, t + 0.1, 130, 2.2, 0.08)
  },
  labBossDie: (e, v) => {
    riser(e, v, 1.1, 0.8)
    for (let i = 0; i < 6; i++)
      explode(e, v, 3 + i * 0.5, 1.1 + i * 0.14, rnd(-0.7, 0.7), 0.8)
    explode(e, v, 7, 1.8)
    PLAYERS.labWin(e, v, {})
  },
  labWin: (e, v) => {
    const t = e.ctx.currentTime + 1.2
    for (const f of [110, 164.8, 220, 261.6, 329.6, 440]) {
      for (const dt of [-7, 7]) {
        osc(e, v, t, 2.8, {
          type: 'sawtooth',
          f0: f,
          detune: dt,
          vol: 0.02,
          attack: 0.35,
          rev: 0.7,
          filter: { f0: 500, f1: 2600, q: 0.8, d: 1.2 },
        })
      }
    }
    osc(e, v, t, 2.4, {
      f0: 55,
      vol: 0.22,
      attack: 0.08,
      rev: 0.3,
    })
  },
  // Sons « dans le monde » : communications radio, klaxon, passage de moteurs, ronflement d'un vaisseau mère.
  labRadio: (e, v, o) => {
    const t = e.ctx.currentTime
    const pan = o.pan ?? rnd(-0.5, 0.5)
    osc(e, v, t, 0.07, {
      type: 'square',
      f0: 1500,
      vol: 0.025,
      pan,
      rev: 0.05,
      filter: { type: 'bandpass', f0: 1500, q: 4 },
    })
    const words = 3 + Math.floor(Math.random() * 4)
    for (let i = 0; i < words; i++) {
      const start = t + 0.12 + i * rnd(0.1, 0.18)
      const formant = rnd(500, 1800)
      noise(e, v, start, rnd(0.06, 0.13), {
        type: 'bandpass',
        f0: formant,
        f1: formant * rnd(0.7, 1.4),
        q: 6,
        vol: 0.12,
        pan,
        rev: 0.05,
        attack: 0.01,
      })
      osc(e, v, start, 0.08, {
        type: 'sawtooth',
        f0: rnd(110, 180),
        vol: 0.03,
        pan,
        rev: 0.05,
        filter: { type: 'bandpass', f0: formant, q: 5 },
      })
    }
    const end = t + 0.2 + words * 0.16
    noise(e, v, t, end - t, {
      type: 'bandpass',
      f0: 2400,
      q: 1,
      vol: 0.02,
      pan,
      rev: 0.05,
      attack: 0.02,
    })
    osc(e, v, end, 0.06, {
      type: 'square',
      f0: 1100,
      vol: 0.02,
      pan,
      rev: 0.05,
      filter: { type: 'bandpass', f0: 1100, q: 4 },
    })
  },
  labAlarm: (e, v) => {
    const t = e.ctx.currentTime
    for (let i = 0; i < 3; i++) {
      osc(e, v, t + i * 0.9, 0.85, {
        type: 'sawtooth',
        f0: 420,
        f1: 700,
        vol: 0.05,
        rev: 0.5,
        attack: 0.15,
        filter: { f0: 1400, q: 1 },
      })
    }
  },
  labFlyby: (e, v, o) => {
    const t = e.ctx.currentTime
    const dir = o.pan ?? (Math.random() < 0.5
      ? -1
      : 1)
    osc(e, v, t, 1.6, {
      type: 'sawtooth',
      f0: 180,
      f1: 90,
      vol: 0.06,
      attack: 0.7,
      pan: -dir * 0.9,
      panEnd: dir * 0.9,
      rev: 0.3,
      dur: 1.6,
      filter: { f0: 500, f1: 1400, q: 2, d: 0.8 },
    })
    noise(e, v, t, 1.6, {
      type: 'bandpass',
      f0: 700,
      f1: 300,
      q: 1.2,
      vol: 0.08,
      attack: 0.7,
      pan: -dir * 0.9,
      panEnd: dir * 0.9,
      rev: 0.3,
      dur: 1.6,
    })
  },
  labHum: (e, v) => {
    const t = e.ctx.currentTime
    osc(e, v, t, 5, {
      type: 'sawtooth',
      f0: 46,
      f1: 44,
      vol: 0.07,
      attack: 1.5,
      rev: 0.6,
      filter: { f0: 160, f1: 220, q: 3, d: 5 },
    })
    osc(e, v, t, 5, {
      type: 'sine',
      f0: 92,
      vol: 0.05,
      attack: 1.8,
      rev: 0.4,
    })
  },
  labLock: (e, v) => osc(e, v, e.ctx.currentTime, 0.06, {
    type: 'square',
    f0: 1200,
    vol: 0.03,
    rev: 0.1,
    filter: { f0: 2500 },
  }),
  labLocked: (e, v) => {
    const t = e.ctx.currentTime
    osc(e, v, t, 0.1, {
      type: 'triangle',
      f0: 880,
      vol: 0.06,
      rev: 0.3,
    })
    osc(e, v, t + 0.08, 0.16, {
      type: 'triangle',
      f0: 1320,
      vol: 0.06,
      rev: 0.4,
    })
  },
}

export function isLabSfx(kind: string): kind is LabSfxKind {
  return kind in PLAYERS
}

/**
 * Joue un son du labo.
 *
 * @param ctx - Contexte audio du jeu.
 * @param destination - Noeud de sortie (gain maître).
 * @param kind - Son à jouer.
 * @param volume - Volume de 0 à 1.
 * @param options - Placement stéréo et puissance.
 */
export function playLabSfx(ctx: BaseAudioContext, destination: AudioNode, kind: LabSfxKind, volume: number, options: LabSfxOptions = {}): void {
  if (volume <= 0)
    return
  PLAYERS[kind](engine(ctx, destination), volume, options)
}

/**
 * Ambiance du champ d'astéroïdes : bourdonnement grave du vaisseau et batailles
 * lointaines. Renvoie la fonction qui l'arrête.
 *
 * @param ctx - Contexte audio du jeu.
 * @param destination - Noeud de sortie (gain maître).
 * @param volume - Volume de 0 à 1.
 */
export function startLabAmbient(ctx: BaseAudioContext, destination: AudioNode, volume: number): () => void {
  const e = engine(ctx, destination)
  const bus = ctx.createGain()
  bus.gain.value = 0
  bus.gain.setTargetAtTime(volume, ctx.currentTime, 1.5)
  bus.connect(e.out)
  const nodes: AudioScheduledSourceNode[] = []
  for (const [f, type, level] of [
    [38, 'sawtooth', 0.05],
    [57.2, 'sawtooth', 0.035],
    [28, 'sine', 0.12],
  ] as Array<[number, OscillatorType, number]>) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    const filter = ctx.createBiquadFilter()
    const lfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()
    o.type = type
    o.frequency.value = f
    filter.type = 'lowpass'
    filter.frequency.value = 140
    lfo.frequency.value = 0.07 + Math.random() * 0.05
    lfoGain.gain.value = 60
    lfo.connect(lfoGain)
    lfoGain.connect(filter.frequency)
    g.gain.value = level
    o.connect(filter)
    filter.connect(g)
    g.connect(bus)
    o.start()
    lfo.start()
    nodes.push(o, lfo)
  }
  const hiss = ctx.createBufferSource()
  hiss.buffer = e.noise
  hiss.loop = true
  const hissFilter = ctx.createBiquadFilter()
  hissFilter.type = 'bandpass'
  hissFilter.frequency.value = 380
  hissFilter.Q.value = 0.5
  const hissGain = ctx.createGain()
  hissGain.gain.value = 0.03
  hiss.connect(hissFilter)
  hissFilter.connect(hissGain)
  hissGain.connect(bus)
  hiss.start()
  nodes.push(hiss)

  // Bataille lointaine : tirs et explosions étouffés, très en retrait.
  const far = ctx.createBiquadFilter()
  far.type = 'lowpass'
  far.frequency.value = 1500
  const farGain = ctx.createGain()
  farGain.gain.value = 0.3 * volume
  far.connect(farGain)
  farGain.connect(e.out)
  const farEngine: Engine = { ...e, out: far }
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false
  const schedule = () => {
    if (stopped)
      return
    const pan = rnd(-0.9, 0.9)
    if (Math.random() < 0.55) {
      const count = 1 + Math.floor(Math.random() * 4)
      for (let i = 0; i < count; i++)
        setTimeout(() => !stopped && shot(farEngine, 1, pan), i * 90)
    }
    else {
      explode(farEngine, 1, rnd(1, 3), 0, pan, 0.6)
    }
    timer = setTimeout(schedule, rnd(1400, 4800))
  }
  timer = setTimeout(schedule, 1500)

  return () => {
    stopped = true
    if (timer)
      clearTimeout(timer)
    const now = ctx.currentTime
    bus.gain.setTargetAtTime(0, now, 0.3)
    nodes.forEach((node) => {
      try {
        node.stop(now + 1.5)
      }
      catch {}
    })
  }
}
