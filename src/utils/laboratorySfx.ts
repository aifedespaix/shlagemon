/**
 * Sons du labo, synthétisés en couches (FM, bruit filtré, sub, réverbération) pour
 * une ambiance de bataille spatiale. Aucun fichier à charger : tout est calculé
 * dans le contexte audio du jeu, comme `synthSfx`.
 */

import { isLowPowerDevice } from './lowPower'

export type LabSfxKind
  = | 'labShot'
    | 'labBoom'
    | 'labGold'
    | 'labRelic'
    | 'labChain'
    | 'labFrenzyOn'
    | 'labFrenzyOff'
    | 'labFrenzyRenew'
    | 'labFrenzyTick'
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
    | 'labHoleArm'
    | 'labHoleFire'
    | 'labDeflect'
    | 'labPodBreak'
    | 'labShieldDown'
    | 'labLootPing'
    | 'labLootFanfare'
    | 'labLootItem'
    | 'labFighterDie'
    | 'labShotFrenzy'
    | 'labBurst'
    | 'labTurret'

export interface LabSfxOptions {
  /** Placement stéréo de -1 (gauche) à 1 (droite). */
  pan?: number
  /** Puissance de l'explosion (1 petite, 6 énorme) ou palier de chaîne pour `labChain`. */
  power?: number
  /** Mort de l'astéroïde (`DeathStyle`) : implosion, coupe, évaporation… */
  style?: string
  /** Matière de l'astéroïde (`SurfaceKind`) : glace, lave, or… */
  surface?: string
  /** Vaisseau mère qui arrive : croiseur, ruche ou soucoupe. */
  variant?: string
}

interface Engine {
  ctx: BaseAudioContext
  out: GainNode
  reverb: GainNode
  noise: AudioBuffer
  /** Débuts des dernières explosions : au-delà d'un seuil, les suivantes sont allégées. */
  recent: number[]
  /** Sources programmées ou en cours, partagées avec l'ambiance. */
  voices: { live: number }
  /** Appareil modeste : moins de couches, réverbération courte. */
  lite: boolean
}

/**
 * Au-delà, le fil audio d'un téléphone ne suit plus : le son craque puis se coupe.
 * Mieux vaut perdre une couche d'une explosion que tout le son.
 */
const MAX_VOICES = { lite: 40, full: 110 }

/** Réserve une voix pour `source` ; faux quand le budget est plein. */
function claim(e: Engine, source: AudioScheduledSourceNode): boolean {
  if (e.voices.live >= (e.lite ? MAX_VOICES.lite : MAX_VOICES.full))
    return false
  e.voices.live++
  source.addEventListener('ended', () => {
    e.voices.live--
  }, { once: true })
  return true
}

/** Vrai quand la moitié du budget est prise : on se passe des détails (éclats, gravier). */
function busy(e: Engine): boolean {
  return e.voices.live > (e.lite ? MAX_VOICES.lite : MAX_VOICES.full) / 2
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
  // La réverbération est le nœud le plus coûteux : courte et mono sur téléphone.
  const lite = isLowPowerDevice()
  const channels = lite ? 1 : 2
  const length = Math.floor(ctx.sampleRate * (lite ? 1.1 : 2.8))
  const impulse = ctx.createBuffer(channels, length, ctx.sampleRate)
  for (let c = 0; c < channels; c++) {
    const data = impulse.getChannelData(c)
    for (let i = 0; i < length; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2.6
  }
  const convolver = ctx.createConvolver()
  convolver.buffer = impulse
  const reverb = ctx.createGain()
  const wet = ctx.createGain()
  wet.gain.value = lite ? 0.4 : 0.6
  reverb.connect(convolver)
  convolver.connect(wet)
  wet.connect(out)
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const nd = noise.getChannelData(0)
  for (let i = 0; i < nd.length; i++)
    nd[i] = Math.random() * 2 - 1
  const created: Engine = {
    ctx,
    out,
    reverb,
    noise,
    recent: [],
    voices: { live: 0 },
    lite,
  }
  engines.set(ctx, created)
  return created
}

interface RouteOptions { pan?: number, panEnd?: number | null, rev?: number, t?: number, dur?: number }

function route(e: Engine, node: AudioNode, o: RouteOptions = {}) {
  const { pan = 0, panEnd = null, rev = 0.2, t = e.ctx.currentTime, dur = 1 } = o
  let last = node
  // Un son centré et fixe n'a pas besoin de panoramique.
  if (pan !== 0 || panEnd !== null) {
    const panner = e.ctx.createStereoPanner()
    // Les décalages aléatoires autour d'un point d'impact peuvent sortir de [-1, 1].
    const clamp = (value: number) => Math.max(-1, Math.min(1, value))
    panner.pan.setValueAtTime(clamp(pan), t)
    if (panEnd !== null)
      panner.pan.linearRampToValueAtTime(clamp(panEnd), t + dur)
    node.connect(panner)
    last = panner
  }
  last.connect(e.out)
  if (rev < (e.lite ? 0.25 : 0.05))
    return
  const send = e.ctx.createGain()
  send.gain.value = rev
  last.connect(send)
  send.connect(e.reverb)
}

interface NoiseOptions extends RouteOptions { type?: BiquadFilterType, f0?: number, f1?: number | null, q?: number, vol?: number, attack?: number }

function noise(e: Engine, v: number, t: number, dur: number, o: NoiseOptions = {}) {
  const { type = 'lowpass', f0 = 2000, f1 = null, q = 0.7, vol = 0.2, attack = 0.002 } = o
  const source = e.ctx.createBufferSource()
  if (!claim(e, source))
    return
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
  if (!claim(e, node))
    return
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
  if (!claim(e, carrier))
    return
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

/** Tire une variante différente de la précédente : deux sons de suite ne sont jamais identiques. */
const lastPick = new Map<string, number>()
function pick(key: string, count: number): number {
  let index = Math.floor(Math.random() * count)
  if (index === lastPick.get(key))
    index = (index + 1) % count
  lastPick.set(key, index)
  return index
}

/** Vrai quand beaucoup d'explosions se chevauchent (rafale, onde nucléaire) : on garde le corps du son, sans les détails. */
function crowded(e: Engine): boolean {
  const now = e.ctx.currentTime
  e.recent = e.recent.filter(at => now - at < 0.6)
  e.recent.push(now)
  return e.recent.length > (e.lite ? 2 : 5) || busy(e)
}

/** Caractères d'explosion : sèche, profonde, crépitante, double. */
const BLASTS = [
  {
    crack: 1.5,
    body: 0.8,
    sub: 0.8,
    tail: 0.7,
    tone: 1.35,
    sparks: 0.6,
  },
  {
    crack: 0.6,
    body: 1,
    sub: 1.3,
    tail: 1.3,
    tone: 0.7,
    sparks: 0.6,
  },
  {
    crack: 1,
    body: 0.8,
    sub: 0.9,
    tail: 1.1,
    tone: 1.1,
    sparks: 2,
  },
  {
    crack: 1.1,
    body: 1,
    sub: 1.1,
    tail: 0.9,
    tone: 0.9,
    sparks: 1,
  },
]

function explode(e: Engine, v: number, power: number, delay = 0, pan = rnd(-0.35, 0.35), gain = 1) {
  const t = e.ctx.currentTime + delay
  const light = crowded(e)
  const index = pick('blast', BLASTS.length)
  const blast = BLASTS[index]
  const k = blast.tone * rnd(0.88, 1.14)
  const d = (0.8 + power * 0.28) * blast.tail
  noise(e, v, t, d, {
    f0: 3400 * k,
    f1: 150 * k,
    vol: 0.36 * gain * blast.body,
    attack: 0.005,
    pan,
    rev: 0.45,
  })
  osc(e, v, t, 1 + power * 0.12, {
    f0: 78 * k,
    f1: 22,
    vol: 0.55 * gain * blast.sub,
    pan,
    rev: 0.3,
  })
  noise(e, v, t, 0.14, {
    type: 'highpass',
    f0: 2600 * k,
    vol: 0.3 * gain * blast.crack,
    pan,
    rev: 0.25,
  })
  if (light)
    return
  noise(e, v, t, d * 1.4, {
    f0: 700 * k,
    f1: 70,
    vol: 0.22 * gain,
    attack: 0.02,
    pan,
    rev: 0.6,
  })
  osc(e, v, t + 0.02, 0.5, {
    type: 'triangle',
    f0: 190 * k,
    f1: 45,
    vol: 0.2 * gain,
    pan,
    rev: 0.2,
  })
  // Double détonation : une seconde charge part juste après la première.
  if (index === 3) {
    noise(e, v, t + 0.11, d * 0.7, {
      f0: 2200 * k,
      f1: 110,
      vol: 0.28 * gain,
      pan: pan * -0.6,
      rev: 0.5,
    })
    osc(e, v, t + 0.11, 0.7, {
      f0: 58 * k,
      f1: 24,
      vol: 0.4 * gain,
      pan,
    })
  }
  const sparks = Math.round((7 + power * 3) * blast.sparks * (e.lite ? 0.3 : 1))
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

/** Couche propre à la matière touchée : gravier, glace, gaz, lave, or. */
function surfaceLayer(e: Engine, v: number, surface: string | undefined, delay: number, pan: number) {
  const t = e.ctx.currentTime + delay
  if (busy(e))
    return
  if (surface === 'ice') {
    for (let i = 0; i < 8; i++) {
      osc(e, v, t + rnd(0, 0.35), rnd(0.12, 0.4), {
        f0: rnd(2400, 6200),
        vol: rnd(0.015, 0.04),
        pan: pan + rnd(-0.4, 0.4),
        rev: 0.6,
      })
    }
    noise(e, v, t, 0.25, {
      type: 'highpass',
      f0: 6000,
      vol: 0.16,
      pan,
      rev: 0.4,
    })
  }
  else if (surface === 'gas') {
    osc(e, v, t, 0.9, {
      f0: 130,
      f1: 34,
      vol: 0.4,
      pan,
      rev: 0.6,
    })
    noise(e, v, t, 1.1, {
      type: 'bandpass',
      f0: 300,
      f1: 1500,
      q: 1.2,
      vol: 0.2,
      attack: 0.12,
      pan,
      rev: 0.7,
    })
  }
  else if (surface === 'lava') {
    noise(e, v, t, 1.2, {
      type: 'highpass',
      f0: 3500,
      f1: 7500,
      vol: 0.1,
      attack: 0.08,
      pan,
      rev: 0.3,
    })
    for (let i = 0; i < 5; i++) {
      osc(e, v, t + rnd(0.1, 0.7), 0.12, {
        f0: rnd(90, 200),
        f1: rnd(220, 420),
        vol: 0.09,
        pan,
        rev: 0.3,
      })
    }
  }
  else if (surface === 'rust') {
    fm(e, v, t, 0.6, {
      fc: rnd(170, 260),
      fmod: rnd(390, 520),
      idx0: 420,
      f1: 90,
      vol: 0.09,
      pan,
      rev: 0.4,
    })
  }
  else {
    for (let i = 0; i < 7; i++) {
      noise(e, v, t + 0.08 + i * rnd(0.03, 0.07), 0.05, {
        type: 'bandpass',
        f0: rnd(350, 1100),
        q: 3,
        vol: rnd(0.08, 0.2) * (1 - i * 0.09),
        pan: pan + rnd(-0.4, 0.4),
        rev: 0.2,
      })
    }
  }
}

/** Mort d'un astéroïde : le son suit l'animation (implosion, coupe, évaporation, gonflement, éclatement). */
function deathBoom(e: Engine, v: number, o: LabSfxOptions) {
  const t = e.ctx.currentTime
  const pan = o.pan ?? rnd(-0.35, 0.35)
  const power = o.power ?? 1
  if (o.style === 'crumple') {
    // La roche se tasse en grinçant, l'air est aspiré, puis tout lâche.
    noise(e, v, t, 0.42, {
      type: 'bandpass',
      f0: 3200,
      f1: 260,
      q: 1.6,
      vol: 0.26,
      attack: 0.36,
      pan,
      rev: 0.3,
    })
    fm(e, v, t, 0.42, {
      fc: 420,
      fmod: 97,
      idx0: 300,
      f1: 70,
      vol: 0.09,
      pan,
      rev: 0.3,
    })
    explode(e, v, power + 0.8, 0.42, pan)
    surfaceLayer(e, v, o.surface, 0.44, pan)
  }
  else if (o.style === 'slice') {
    // Lame d'énergie, puis les deux moitiés qui éclatent au loin.
    osc(e, v, t, 0.35, {
      type: 'sawtooth',
      f0: 5200,
      f1: 700,
      vol: 0.09,
      pan,
      rev: 0.5,
      filter: {
        type: 'bandpass',
        f0: 5000,
        f1: 1200,
        q: 3,
      },
    })
    bell(e, v, t + 0.02, rnd(620, 820), [1, 2.76, 5.4], 0.9, 0.06, pan, 0.6)
    osc(e, v, t, 0.4, {
      f0: 110,
      f1: 36,
      vol: 0.45,
      pan,
      rev: 0.2,
    })
    surfaceLayer(e, v, o.surface, 0.05, pan)
    explode(e, v, 0.6, 0.92, pan - 0.3, 0.5)
    explode(e, v, 0.6, 1, pan + 0.3, 0.5)
  }
  else if (o.style === 'vapor') {
    // Chauffé à blanc : un sifflement qui monte et se dissipe, avec un souffle sourd.
    noise(e, v, t, 0.9, {
      type: 'highpass',
      f0: 1500,
      f1: 9000,
      vol: 0.26,
      attack: 0.05,
      pan,
      rev: 0.6,
    })
    osc(e, v, t, 0.7, {
      type: 'triangle',
      f0: 260,
      f1: 1500,
      vol: 0.06,
      attack: 0.1,
      pan,
      rev: 0.7,
    })
    osc(e, v, t, 0.8, {
      f0: 85,
      f1: 28,
      vol: 0.5,
      pan,
      rev: 0.4,
    })
    noise(e, v, t, 0.7, {
      f0: 1400,
      f1: 120,
      vol: 0.24,
      pan,
      rev: 0.5,
    })
  }
  else if (o.style === 'swell') {
    osc(e, v, t, 0.24, {
      type: 'sawtooth',
      f0: 90,
      f1: 620,
      vol: 0.12,
      attack: 0.18,
      pan,
      filter: { f0: 500, f1: 3500, q: 3 },
    })
    explode(e, v, power + 1, 0.24, pan, 1.1)
    surfaceLayer(e, v, 'lava', 0.26, pan)
  }
  else {
    explode(e, v, power, 0, pan)
    surfaceLayer(e, v, o.surface, 0, pan)
  }
}

/** Tir laser : quatre voix de canon proches, pour que la répétition ne lasse pas. */
const SHOTS = [
  {
    f0: 2700,
    f1: 130,
    dur: 0.24,
    fc: 1900,
    fmod: 740,
    sub: 95,
    type: 'sawtooth' as OscillatorType,
  },
  {
    f0: 2100,
    f1: 170,
    dur: 0.29,
    fc: 1450,
    fmod: 910,
    sub: 78,
    type: 'sawtooth' as OscillatorType,
  },
  {
    f0: 3300,
    f1: 210,
    dur: 0.19,
    fc: 2300,
    fmod: 560,
    sub: 110,
    type: 'square' as OscillatorType,
  },
  {
    f0: 2400,
    f1: 95,
    dur: 0.33,
    fc: 1700,
    fmod: 1130,
    sub: 70,
    type: 'sawtooth' as OscillatorType,
  },
]

function shot(e: Engine, v: number, pan: number) {
  const t = e.ctx.currentTime
  const voice = SHOTS[pick('shot', SHOTS.length)]
  const k = rnd(0.94, 1.07)
  osc(e, v, t, voice.dur, {
    type: voice.type,
    f0: voice.f0 * k,
    f1: voice.f1 * k,
    vol: voice.type === 'square'
      ? 0.1
      : 0.15,
    pan,
    rev: 0.25,
    filter: {
      type: 'bandpass',
      f0: 3800,
      f1: 480,
      q: 2.2,
      d: voice.dur * 0.9,
    },
  })
  fm(e, v, t, voice.dur * 0.85, {
    fc: voice.fc * k,
    fmod: voice.fmod * k,
    idx0: 950,
    f1: 240 * k,
    vol: 0.1,
    pan,
    rev: 0.3,
  })
  osc(e, v, t, 0.14, {
    f0: voice.sub,
    f1: 42,
    vol: 0.26,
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

/** Tir frénétique : canon lourd et surchauffé, court pour rester lisible en rafale. */
function frenzyShot(e: Engine, v: number, pan: number) {
  const t = e.ctx.currentTime
  const k = [1, 1.12, 0.89][pick('frenzyShot', 3)]
  osc(e, v, t, 0.13, {
    type: 'sawtooth',
    f0: 1500 * k,
    f1: 110 * k,
    vol: 0.16,
    pan,
    rev: 0.15,
    filter: { f0: 4200, f1: 500, q: 3 },
  })
  osc(e, v, t, 0.11, {
    f0: 140 * k,
    f1: 48,
    vol: 0.38,
    pan,
    rev: 0.05,
  })
  noise(e, v, t, 0.05, {
    type: 'bandpass',
    f0: 2800,
    q: 0.8,
    vol: 0.2,
    pan,
    rev: 0.1,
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
  labShotFrenzy: (e, v, o) => frenzyShot(e, v, o.pan ?? 0),
  // Mitrailleuse du drone : claquement sec et grave, un peu plus aigu à chaque trait de la rafale.
  labBurst: (e, v, o) => {
    const t = e.ctx.currentTime
    const pan = o.pan ?? 0.4
    const k = (1 + Math.min(12, o.power ?? 0) * 0.025) * rnd(0.97, 1.03)
    osc(e, v, t, 0.13, {
      type: 'sawtooth',
      f0: 1500 * k,
      f1: 170,
      vol: 0.1,
      pan,
      rev: 0.18,
      filter: {
        type: 'bandpass',
        f0: 2900 * k,
        f1: 520,
        q: 1.8,
        d: 0.11,
      },
    })
    osc(e, v, t, 0.09, { f0: 210 * k, f1: 60, vol: 0.2, pan })
    noise(e, v, t, 0.035, {
      type: 'highpass',
      f0: 3200,
      q: 0.8,
      vol: 0.05,
      pan,
    })
  },
  // Tourelle du croiseur : décharge lourde, plus lointaine.
  labTurret: (e, v, o) => {
    const t = e.ctx.currentTime
    const pan = o.pan ?? 0
    osc(e, v, t, 0.42, {
      type: 'square',
      f0: 620 * rnd(0.92, 1.08),
      f1: 70,
      vol: 0.07,
      pan,
      rev: 0.5,
      filter: {
        type: 'bandpass',
        f0: 1500,
        f1: 260,
        q: 1.5,
        d: 0.35,
      },
    })
    osc(e, v, t, 0.3, {
      f0: 130,
      f1: 42,
      vol: 0.2,
      pan,
      rev: 0.4,
    })
  },
  labBoom: deathBoom,
  labGold: (e, v, o) => {
    deathBoom(e, v, { ...o, power: 2.2 })
    const t = e.ctx.currentTime
    bell(e, v, t + 0.05, 1318, [1, 1.5, 2.01, 2.51, 3.02], 1.6, 0.08, 0, 0.8)
    bell(e, v, t + 0.22, 1760, [1, 2.01, 3.02], 1.3, 0.05, 0.3, 0.8)
  },
  labRelic: (e, v, o) => {
    deathBoom(e, v, { ...o, power: 2.6, surface: 'ice' })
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
  // Frénésie relancée par un doré : coup sourd, arpège qui grimpe et pluie de cloches.
  labFrenzyRenew: (e, v) => {
    const t = e.ctx.currentTime
    osc(e, v, t, 0.7, { f0: 160, f1: 34, vol: 0.6, rev: 0.3 })
    noise(e, v, t, 0.45, {
      type: 'highpass',
      f0: 1200,
      f1: 9000,
      vol: 0.16,
      rev: 0.5,
    })
    const notes = [523, 659, 784, 1047, 1319, 1568]
    notes.forEach((f, i) => osc(e, v, t + 0.04 + i * 0.055, 0.22, {
      type: 'square',
      f0: f,
      vol: 0.09,
      rev: 0.35,
      pan: i % 2
        ? 0.35
        : -0.35,
      filter: { f0: 5200 },
    }))
    bell(e, v, t + 0.38, 2093, [1, 1.26, 1.5, 2.01], 1.5, 0.11, 0, 0.8)
  },
  // Décompte des dernières secondes : `power` = secondes restantes, de plus en plus aigu et pressant.
  labFrenzyTick: (e, v, o) => {
    const t = e.ctx.currentTime
    const left = Math.min(3, Math.max(1, o.power ?? 3))
    const f = [1480, 1175, 988][left - 1]
    const beeps = left === 1
      ? [0, 0.16, 0.32, 0.48]
      : [0, 0.2]
    for (const at of beeps) {
      osc(e, v, t + at, 0.11, {
        type: 'square',
        f0: f,
        vol: 0.2,
        hold: 0.06,
        rev: 0.12,
        filter: { f0: 4200 },
      })
      osc(e, v, t + at, 0.11, { f0: f * 2, vol: 0.08, rev: 0.12 })
    }
    // Battement de cœur sous les bips.
    osc(e, v, t, 0.16, { f0: 95, f1: 40, vol: 0.55 })
    osc(e, v, t + 0.18, 0.16, { f0: 80, f1: 36, vol: 0.4 })
  },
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
  // Entrée d'un vaisseau mère : chacun a sa signature.
  labAlert: (e, v, o) => {
    const t = e.ctx.currentTime
    braam(e, v * (o.variant && o.variant !== 'cruiser'
      ? 0.6
      : 1))
    if (o.variant === 'hive') {
      // Essaim : bourdonnement battant et cliquetis d'insectes.
      for (const f of [92, 97, 139]) {
        osc(e, v, t + 0.2, 3, {
          type: 'sawtooth',
          f0: f,
          f1: f * 1.12,
          vol: 0.06,
          attack: 1,
          rev: 0.6,
          filter: {
            type: 'bandpass',
            f0: 500,
            f1: 1600,
            q: 5,
          },
        })
      }
      for (let i = 0; i < 18; i++) {
        noise(e, v, t + 0.6 + i * rnd(0.06, 0.12), 0.025, {
          type: 'bandpass',
          f0: rnd(2500, 5000),
          q: 9,
          vol: 0.12,
          pan: rnd(-0.8, 0.8),
          rev: 0.5,
        })
      }
    }
    else if (o.variant === 'saucer') {
      // Soucoupe : thérémine qui ondule d'un côté à l'autre.
      const notes = [660, 880, 590, 990, 440]
      notes.forEach((f, i) => osc(e, v, t + 0.3 + i * 0.42, 0.5, {
        f0: f,
        f1: notes[(i + 1) % notes.length],
        vol: 0.09,
        attack: 0.1,
        pan: i % 2
          ? 0.6
          : -0.6,
        rev: 0.9,
      }))
    }
  },
  // Chasseur abattu : moteur qui décroche en hurlant, puis l'explosion.
  labFighterDie: (e, v, o) => {
    const t = e.ctx.currentTime
    const pan = o.pan ?? rnd(-0.5, 0.5)
    osc(e, v, t, 0.55, {
      type: 'sawtooth',
      f0: 1300 * rnd(0.85, 1.2),
      f1: 160,
      vol: 0.12,
      pan,
      panEnd: -pan,
      rev: 0.5,
      dur: 0.55,
      filter: {
        type: 'bandpass',
        f0: 2200,
        f1: 500,
        q: 3,
      },
    })
    explode(e, v, 1.6, 0, pan)
    explode(e, v, 2.4, 0.32, pan * -0.5, 0.8)
  },
  // Un gain se pose dans le coin de l'écran : choc métallique, puis un accord propre à son rang.
  labLootItem: (e, v, o) => {
    const t = e.ctx.currentTime
    const pan = o.pan ?? 0.5
    const rank = Math.min(2, Math.max(0, Math.round(o.power ?? 0)))
    osc(e, v, t, 0.22, {
      f0: 150,
      f1: 46,
      vol: 0.5,
      pan,
      rev: 0.15,
    })
    noise(e, v, t, 0.07, {
      type: 'bandpass',
      f0: 1900,
      q: 1.5,
      vol: 0.3,
      pan,
      rev: 0.2,
    })
    if (rank === 0) {
      for (let i = 0; i < 10; i++) {
        osc(e, v, t + 0.04 + i * 0.035, 0.18, {
          type: 'triangle',
          f0: 1200 * 2 ** ((i * 2) / 12),
          vol: 0.05,
          pan,
          rev: 0.4,
        })
      }
    }
    else {
      bell(e, v, t + 0.05, rank === 1
        ? 587
        : 880, [1, 1.26, 1.5, 2.01, 3.02], 1 + rank * 0.5, 0.06 + rank * 0.02, pan, 0.8)
    }
  },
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
  // Missile nucléaire : verrou qui claque, allumage, puis rugissement de fusée qui s'éloigne.
  labNukeFire: (e, v, o) => {
    const t = e.ctx.currentTime
    const pan = o.pan ?? 0.7
    osc(e, v, t, 0.18, {
      type: 'square',
      f0: 220,
      f1: 90,
      vol: 0.18,
      pan,
      rev: 0.15,
      filter: { f0: 1200, q: 2 },
    })
    noise(e, v, t, 0.06, {
      type: 'bandpass',
      f0: 3000,
      q: 3,
      vol: 0.2,
      pan,
      rev: 0.1,
    })
    noise(e, v, t + 0.12, 1.3, {
      type: 'bandpass',
      f0: 500,
      f1: 2200,
      q: 0.7,
      vol: 0.34,
      attack: 0.25,
      pan,
      panEnd: 0,
      rev: 0.35,
      dur: 1.3,
    })
    noise(e, v, t + 0.12, 1.3, {
      f0: 900,
      f1: 200,
      vol: 0.2,
      attack: 0.1,
      pan,
      panEnd: 0,
      rev: 0.3,
      dur: 1.3,
    })
    osc(e, v, t + 0.1, 1.2, {
      f0: 55,
      f1: 38,
      vol: 0.45,
      attack: 0.15,
      rev: 0.2,
    })
    osc(e, v, t + 0.12, 1.2, {
      type: 'sawtooth',
      f0: 110,
      f1: 260,
      vol: 0.05,
      attack: 0.3,
      pan,
      panEnd: 0,
      rev: 0.4,
      dur: 1.2,
      filter: { f0: 400, f1: 1800, q: 1.5, d: 1.1 },
    })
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
  // Armement du trou noir : un grondement qui se charge, avec une plainte qui monte.
  labHoleArm: (e, v) => {
    const t = e.ctx.currentTime
    osc(e, v, t, 1.3, {
      f0: 40,
      f1: 150,
      vol: 0.28,
      attack: 0.5,
      rev: 0.4,
    })
    osc(e, v, t, 1.3, {
      type: 'sawtooth',
      f0: 80,
      f1: 330,
      vol: 0.06,
      attack: 0.6,
      rev: 0.5,
      filter: { f0: 200, f1: 2600, q: 4, d: 1.2 },
    })
    bell(e, v, t + 0.9, 660, [1, 1.5, 2.02], 1.4, 0.05, 0, 0.9)
    noise(e, v, t, 1.2, {
      type: 'bandpass',
      f0: 200,
      f1: 3000,
      q: 3,
      vol: 0.12,
      attack: 1,
      rev: 0.5,
    })
  },
  // Lancer de la sonde : claquement sourd puis sifflement qui s'éloigne.
  labHoleFire: (e, v, o) => {
    const t = e.ctx.currentTime
    const pan = o.pan ?? -0.7
    osc(e, v, t, 0.5, {
      f0: 90,
      f1: 32,
      vol: 0.55,
      pan,
      rev: 0.2,
    })
    noise(e, v, t, 0.1, {
      type: 'highpass',
      f0: 2500,
      vol: 0.3,
      pan,
      rev: 0.1,
    })
    osc(e, v, t + 0.05, 1, {
      type: 'sine',
      f0: 300,
      f1: 1400,
      vol: 0.1,
      attack: 0.5,
      pan,
      panEnd: 0,
      rev: 0.6,
      dur: 1,
    })
    osc(e, v, t + 0.05, 1, {
      type: 'sawtooth',
      f0: 150,
      f1: 700,
      vol: 0.04,
      attack: 0.5,
      pan,
      panEnd: 0,
      rev: 0.5,
      dur: 1,
      filter: { f0: 500, f1: 2500, q: 3, d: 1 },
    })
  },
  // Tir qui ricoche sur une coque : un « tink » métallique.
  labDeflect: (e, v, o) => {
    const t = e.ctx.currentTime
    const pan = o.pan ?? rnd(-0.4, 0.4)
    bell(e, v, t, rnd(900, 1300), [1, 2.4, 4.1, 6.3], 0.35, 0.09, pan, 0.2)
    noise(e, v, t, 0.05, {
      type: 'highpass',
      f0: 5000,
      vol: 0.18,
      pan,
      rev: 0.1,
    })
  },
  // Nacelle de bouclier détruite : verre brisé et arc électrique.
  labPodBreak: (e, v) => {
    const t = e.ctx.currentTime
    for (let i = 0; i < 9; i++) {
      noise(e, v, t + i * rnd(0.01, 0.04), 0.06, {
        type: 'bandpass',
        f0: rnd(2500, 8000),
        q: 5,
        vol: rnd(0.08, 0.16),
        pan: rnd(-0.5, 0.5),
        rev: 0.3,
      })
    }
    osc(e, v, t, 0.5, {
      type: 'sawtooth',
      f0: 2200,
      f1: 180,
      vol: 0.09,
      rev: 0.4,
      filter: { f0: 4000, f1: 300, q: 2, d: 0.4 },
    })
    explode(e, v, 2.2)
  },
  // Bouclier tombé : le vaisseau se vide de son énergie.
  labShieldDown: (e, v) => {
    const t = e.ctx.currentTime
    osc(e, v, t, 1.5, {
      type: 'sawtooth',
      f0: 900,
      f1: 40,
      vol: 0.14,
      rev: 0.6,
      filter: { f0: 5000, f1: 120, q: 3, d: 1.3 },
    })
    osc(e, v, t + 0.1, 1.2, { f0: 65, f1: 25, vol: 0.5 })
    noise(e, v, t, 1.2, {
      f0: 4000,
      f1: 100,
      vol: 0.28,
      rev: 0.7,
    })
    explode(e, v, 4, 0.2)
    bell(e, v, t + 0.5, 440, [1, 1.5, 2.01], 1.8, 0.05, 0, 0.9)
  },
  // Chaque caisse ramassée : une note qui monte (power = rang de la caisse).
  labLootPing: (e, v, o) => {
    const t = e.ctx.currentTime
    const steps = [0, 2, 4, 7, 9, 12, 14, 16, 19]
    const midi = 76 + steps[Math.min(steps.length - 1, Math.max(0, Math.round(o.power ?? 0)))]
    const f = 440 * 2 ** ((midi - 69) / 12)
    osc(e, v, t, 0.5, {
      type: 'triangle',
      f0: f,
      vol: 0.1,
      attack: 0.002,
      rev: 0.5,
    })
    osc(e, v, t, 0.35, {
      type: 'sine',
      f0: f * 2,
      vol: 0.05,
      attack: 0.002,
      rev: 0.6,
    })
    noise(e, v, t, 0.05, {
      type: 'highpass',
      f0: 7000,
      vol: 0.08,
      rev: 0.2,
    })
  },
  // Fin du butin : fanfare de coffre.
  labLootFanfare: (e, v) => {
    const t = e.ctx.currentTime
    const notes = [
      [0, 60],
      [0.12, 64],
      [0.24, 67],
      [0.36, 72],
      [0.55, 76],
    ]
    for (const [dt, midi] of notes) {
      const f = 440 * 2 ** ((midi - 69) / 12)
      for (const detune of [-6, 6]) {
        osc(e, v, t + dt, 1.4, {
          type: 'sawtooth',
          f0: f,
          detune,
          vol: 0.04,
          attack: 0.01,
          rev: 0.6,
          filter: { f0: 3500, f1: 900, d: 1.2 },
        })
      }
    }
    bell(e, v, t + 0.55, 1568, [1, 2.01, 3.02, 4.2], 2.2, 0.08, 0, 0.9)
    osc(e, v, t, 1.2, { f0: 65, f1: 40, vol: 0.3 })
    noise(e, v, t + 0.55, 0.8, {
      type: 'highpass',
      f0: 6000,
      vol: 0.1,
      rev: 0.6,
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
    timer = setTimeout(schedule, rnd(1400, 4800) * (e.lite ? 2.5 : 1))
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
