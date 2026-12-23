/**
 * Bande originale adaptative du labo (musique extra-diégétique), synthétisée en
 * direct. Chaque événement du champ d'astéroïdes a son humeur : le changement se
 * fait sur la mesure suivante, dans la même tonalité (ré mineur) pour rester
 * musical. Les sons « dans le monde » (radio, klaxon, moteurs) sont joués par la
 * partition elle-même, selon l'humeur.
 */
import type { LabSfxKind } from './laboratorySfx'
import { playLabSfx } from './laboratorySfx'
import { isLowPowerDevice } from './lowPower'

export type LabMood = 'calm' | 'taurus' | 'squadron' | 'mother' | 'storm' | 'belt' | 'frenzy' | 'frenzyHeld'

type BassStyle = 'none' | 'sub' | 'pedal' | 'pulse' | 'drive'
type ArpStyle = 'none' | 'slow' | 'bell' | 'pent' | 'fast'
type DrumStyle = 'none' | 'epic' | 'heart' | 'four' | 'war' | 'break'

interface Chord {
  root: number
  tones: number[]
}

interface MoodSpec {
  bpm: number
  chords: Chord[]
  pad: number
  bass: BassStyle
  arp: ArpStyle
  drums: DrumStyle
  stab: boolean
  /** Niveau de sortie de l'humeur, calé pour sonner au même volume que les pistes du jeu. */
  level: number
  /** Thème héroïque joué aux cuivres, une phrase sur deux. */
  theme?: boolean
  /** Mélodie principale (supersaw) et roulements de caisse claire. */
  lead?: boolean
  /** Sons diégétiques tirés au hasard : type, probabilité par mesure. */
  world: Array<{ kind: LabSfxKind, chance: number }>
}

const MIN9 = [0, 3, 7, 10, 14]
const MAJ7 = [0, 4, 7, 11]
const ADD9 = [0, 4, 7, 14]
const MIN = [0, 3, 7, 12]
const DIM = [0, 3, 6, 9]
const PHRYG = [0, 1, 3, 5, 7, 8, 10, 12]
const PENT = [0, 3, 5, 7, 10, 12, 15, 17]

const MOODS: Record<LabMood, MoodSpec> = {
  calm: {
    bpm: 68,
    chords: [
      { root: 50, tones: MIN9 },
      { root: 46, tones: MAJ7 },
      { root: 53, tones: MAJ7 },
      { root: 48, tones: ADD9 },
    ],
    pad: 0.9,
    bass: 'sub',
    arp: 'slow',
    drums: 'epic',
    stab: false,
    theme: true,
    level: 2.7,
    world: [
      { kind: 'labRadio', chance: 0.12 },
    ],
  },
  taurus: {
    bpm: 80,
    chords: [
      {
        root: 38,
        tones: [0, 1, 7, 12],
      },
      {
        root: 38,
        tones: [0, 3, 6, 10],
      },
    ],
    pad: 0.7,
    bass: 'pedal',
    arp: 'bell',
    drums: 'heart',
    stab: false,
    level: 3.0,
    world: [
      { kind: 'labLock', chance: 0.4 },
    ],
  },
  squadron: {
    bpm: 138,
    chords: [
      { root: 38, tones: MIN },
      { root: 34, tones: MIN },
      { root: 41, tones: MIN },
      { root: 36, tones: MIN },
    ],
    pad: 0.35,
    bass: 'drive',
    arp: 'fast',
    drums: 'four',
    stab: false,
    level: 2.2,
    world: [
      { kind: 'labFlyby', chance: 0.7 },
      { kind: 'labRadio', chance: 0.45 },
    ],
  },
  mother: {
    bpm: 90,
    chords: [
      { root: 38, tones: MIN },
      {
        root: 34,
        tones: [0, 4, 7],
      },
      { root: 43, tones: MIN },
      {
        root: 33,
        tones: [0, 4, 7, 10],
      },
    ],
    pad: 0.8,
    bass: 'pedal',
    arp: 'none',
    drums: 'war',
    stab: true,
    level: 2.0,
    world: [
      { kind: 'labHum', chance: 0.35 },
      { kind: 'labAlarm', chance: 0.18 },
      { kind: 'labRadio', chance: 0.3 },
    ],
  },
  storm: {
    bpm: 58,
    chords: [
      {
        root: 38,
        tones: [0, 6, 12],
      },
      { root: 39, tones: DIM },
    ],
    pad: 1,
    bass: 'sub',
    arp: 'bell',
    drums: 'none',
    stab: false,
    level: 3.3,
    world: [
      { kind: 'labWhoosh', chance: 0.4 },
    ],
  },
  belt: {
    bpm: 124,
    chords: [
      { root: 50, tones: MIN },
      { root: 46, tones: MAJ7 },
      { root: 53, tones: MAJ7 },
      { root: 48, tones: ADD9 },
    ],
    pad: 0.4,
    bass: 'pulse',
    arp: 'pent',
    drums: 'break',
    stab: false,
    level: 2.4,
    world: [
      { kind: 'labRadio', chance: 0.3 },
    ],
  },
  // Tir frénétique armé : la tension monte, on attend que le joueur reste appuyé.
  frenzy: {
    bpm: 150,
    chords: [
      { root: 38, tones: MIN },
      { root: 41, tones: MIN },
      { root: 34, tones: MIN },
      { root: 43, tones: MIN },
    ],
    pad: 0.55,
    bass: 'pulse',
    arp: 'fast',
    drums: 'heart',
    stab: false,
    level: 3.3,
    world: [],
  },
  // Rafale en cours : le « drop », tout plein, qui donne envie de ne pas relâcher.
  frenzyHeld: {
    bpm: 150,
    chords: [
      { root: 38, tones: MIN },
      { root: 41, tones: MIN },
      { root: 34, tones: MIN },
      { root: 43, tones: MIN },
    ],
    pad: 0.5,
    bass: 'drive',
    arp: 'fast',
    drums: 'four',
    stab: false,
    lead: true,
    level: 2.2,
    world: [],
  },
}

const ARP_PATTERNS: Record<Exclude<ArpStyle, 'none'>, number[]> = {
  slow: [
    0,
    -1,
    2,
    -1,
    1,
    -1,
    3,
    -1,
    2,
    -1,
    1,
    -1,
    4,
    -1,
    2,
    -1,
  ],
  bell: [
    0,
    -1,
    -1,
    3,
    -1,
    -1,
    1,
    -1,
    -1,
    5,
    -1,
    -1,
    2,
    -1,
    4,
    -1,
  ],
  pent: [
    0,
    2,
    4,
    2,
    5,
    4,
    2,
    0,
    1,
    3,
    5,
    3,
    6,
    5,
    3,
    1,
  ],
  fast: [
    0,
    2,
    1,
    3,
    0,
    2,
    4,
    2,
    1,
    3,
    2,
    4,
    0,
    3,
    1,
    5,
  ],
}

/** Mélodie du « drop » : degrés de ré mineur naturel (0 = ré), deux mesures qui se répondent. */
const D_MINOR = [0, 2, 3, 5, 7, 8, 10]
const LEAD_BARS: number[][] = [
  [
    14,
    -1,
    14,
    12,
    -1,
    10,
    -1,
    12,
    14,
    -1,
    17,
    -1,
    16,
    -1,
    14,
    -1,
  ],
  [
    12,
    -1,
    12,
    10,
    -1,
    9,
    -1,
    10,
    12,
    -1,
    14,
    -1,
    10,
    -1,
    -1,
    -1,
  ],
  [
    14,
    -1,
    14,
    12,
    -1,
    10,
    -1,
    12,
    14,
    -1,
    17,
    -1,
    19,
    -1,
    17,
    -1,
  ],
  [
    16,
    -1,
    14,
    12,
    -1,
    10,
    -1,
    9,
    10,
    -1,
    12,
    14,
    12,
    -1,
    -1,
    -1,
  ],
]
/**
 * Thème héroïque de l'espace : [pas, degré de ré mineur, durée en pas], une
 * mesure par accord (ré mineur, si bémol, fa, do).
 */
const HERO_BARS: Array<Array<[number, number, number]>> = [
  [
    [0, 7, 6],
    [6, 11, 10],
  ],
  [
    [0, 12, 6],
    [6, 11, 2],
    [8, 9, 8],
  ],
  [
    [0, 11, 4],
    [4, 13, 4],
    [8, 14, 8],
  ],
  [
    [0, 13, 10],
    [10, 11, 6],
  ],
]

const degreeToMidi = (degree: number) => 38 + 12 * Math.floor(degree / 7) + D_MINOR[((degree % 7) + 7) % 7]

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

/** Poignée de la partition en cours. */
export interface LabScore {
  setMood: (mood: LabMood) => void
  setVolume: (volume: number) => void
  stop: () => void
}

/**
 * Lance la partition adaptative.
 *
 * @param ctx - Contexte audio du jeu.
 * @param destination - Noeud de sortie (gain maître).
 * @param volume - Volume de la musique, de 0 à 1.
 * @param sfxDestination - Sortie des sons diégétiques et volume associé.
 * @param sfxVolume - Volume des effets, de 0 à 1.
 * @param allowsSfx - Filtre des sons diégétiques que le joueur veut entendre.
 */
export function startLabScore(ctx: AudioContext, destination: AudioNode, volume: number, sfxDestination: AudioNode, sfxVolume: number, allowsSfx: (kind: LabSfxKind) => boolean = () => true): LabScore {
  const master = ctx.createGain()
  master.gain.value = 0
  master.gain.setTargetAtTime(volume, ctx.currentTime, 1.2)
  master.connect(destination)
  // Tout passe par `mix` (niveau de l'humeur) puis par un limiteur, pour jouer
  // fort sans saturer.
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -10
  limiter.knee.value = 6
  limiter.ratio.value = 12
  limiter.attack.value = 0.004
  limiter.release.value = 0.25
  limiter.connect(master)
  const mix = ctx.createGain()
  mix.gain.value = MOODS.calm.level
  mix.connect(limiter)
  const echo = ctx.createDelay(1)
  const echoFeedback = ctx.createGain()
  const echoTone = ctx.createBiquadFilter()
  echoTone.type = 'lowpass'
  echoTone.frequency.value = 2400
  echo.delayTime.value = 0.375
  echoFeedback.gain.value = 0.38
  echo.connect(echoTone)
  echoTone.connect(echoFeedback)
  echoFeedback.connect(echo)
  const echoOut = ctx.createGain()
  echoOut.gain.value = 0.5
  echoTone.connect(echoOut)
  echoOut.connect(mix)
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const nd = noise.getChannelData(0)
  for (let i = 0; i < nd.length; i++)
    nd[i] = Math.random() * 2 - 1

  function tone(t: number, dur: number, f: number, o: { type?: OscillatorType, vol: number, attack?: number, lp?: number, lpEnd?: number, send?: number, detune?: number, end?: number }) {
    const osc = ctx.createOscillator()
    osc.type = o.type ?? 'sawtooth'
    osc.frequency.setValueAtTime(f, t)
    if (o.end)
      osc.frequency.exponentialRampToValueAtTime(o.end, t + dur)
    osc.detune.value = o.detune ?? 0
    const gain = ctx.createGain()
    const attack = Math.min(o.attack ?? 0.01, dur * 0.6)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol), t + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    let last: AudioNode = osc
    if (o.lp) {
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(o.lp, t)
      if (o.lpEnd)
        filter.frequency.exponentialRampToValueAtTime(o.lpEnd, t + dur)
      osc.connect(filter)
      last = filter
    }
    last.connect(gain)
    gain.connect(mix)
    if (o.send) {
      const send = ctx.createGain()
      send.gain.value = o.send
      gain.connect(send)
      send.connect(echo)
    }
    osc.start(t)
    osc.stop(t + dur + 0.05)
  }

  function hit(t: number, dur: number, o: { type: BiquadFilterType, f: number, fEnd?: number, vol: number, q?: number }) {
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = o.type
    filter.Q.value = o.q ?? 0.7
    filter.frequency.setValueAtTime(o.f, t)
    if (o.fEnd)
      filter.frequency.exponentialRampToValueAtTime(o.fEnd, t + dur)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(o.vol, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    source.connect(filter)
    filter.connect(gain)
    gain.connect(mix)
    source.start(t, Math.random() * 0.5)
    source.stop(t + dur + 0.05)
  }

  const kick = (t: number, v = 0.5) => tone(t, 0.28, 120, { type: 'sine', vol: v, end: 38 })
  const snare = (t: number, v = 0.22) => {
    hit(t, 0.18, {
      type: 'bandpass',
      f: 1800,
      vol: v,
      q: 0.6,
    })
    tone(t, 0.1, 190, { type: 'triangle', vol: v * 0.7, end: 110 })
  }
  const hat = (t: number, v = 0.06) => hit(t, 0.05, { type: 'highpass', f: 7000, vol: v })
  const tom = (t: number, f: number, v = 0.4) => tone(t, 0.4, f, {
    type: 'sine',
    vol: v,
    end: f * 0.5,
    send: 0.2,
  })

  let mood: LabMood = 'calm'
  let pending: LabMood | null = null
  let step = 0
  let bar = 0
  let nextTime = ctx.currentTime + 0.3
  const lite = isLowPowerDevice()
  /** Avance de programmation : la musique survit à une saccade de cette durée. */
  const lookahead = lite ? 0.8 : 0.45
  let stopped = false

  function playBar(spec: MoodSpec, t: number, chord: Chord, stepDur: number) {
    const barDur = stepDur * 16
    if (spec.pad > 0) {
      for (const [index, interval] of chord.tones.entries()) {
        for (const detune of lite
          ? [0]
          : [-8, 8]) {
          tone(t, barDur * 1.15, hz(chord.root + 12 + interval), {
            type: 'sawtooth',
            vol: (lite ? 0.04 : 0.028) * spec.pad,
            attack: barDur * 0.45,
            lp: 700 + index * 120,
            lpEnd: 1500,
            detune,
            send: 0.25,
          })
        }
      }
    }
    if (spec.stab) {
      for (const interval of [0, 7, 12]) {
        tone(t, 1.1, hz(chord.root + interval), {
          type: 'sawtooth',
          vol: 0.07,
          attack: 0.04,
          lp: 260,
          lpEnd: 1600,
          send: 0.3,
        })
        tone(t, 1.1, hz(chord.root + interval), {
          type: 'sawtooth',
          vol: 0.05,
          attack: 0.04,
          lp: 260,
          lpEnd: 1600,
          detune: 14,
        })
      }
      hit(t, 0.9, {
        type: 'lowpass',
        f: 3500,
        fEnd: 200,
        vol: 0.12,
      })
    }
    for (const world of spec.world) {
      if (Math.random() < world.chance && allowsSfx(world.kind)) {
        playLabSfx(ctx, sfxDestination, world.kind, sfxVolume, {
          pan: Math.random() < 0.5
            ? -0.8
            : 0.8,
        })
      }
    }
  }

  function playStep(spec: MoodSpec, t: number, stepIndex: number, chord: Chord, stepDur: number) {
    if (spec.bass === 'sub' && stepIndex === 0)
      tone(t, stepDur * 15, hz(chord.root - 12), { type: 'sine', vol: 0.16, attack: 0.3 })
    if (spec.bass === 'pedal' && stepIndex === 0) {
      tone(t, stepDur * 16, hz(38), {
        type: 'sawtooth',
        vol: 0.1,
        attack: 0.2,
        lp: 150,
        lpEnd: 260,
      })
    }
    if (spec.bass === 'pulse' && stepIndex % 2 === 0) {
      tone(t, stepDur * 1.6, hz(chord.root - 12), {
        type: 'sawtooth',
        vol: 0.12,
        lp: 320,
        lpEnd: 140,
      })
    }
    if (spec.bass === 'drive') {
      tone(t, stepDur * 0.9, hz(chord.root - 12 + (stepIndex % 8 === 6
        ? 7
        : 0)), {
        type: 'sawtooth',
        vol: stepIndex % 4 === 0
          ? 0.15
          : 0.1,
        lp: 420,
        lpEnd: 180,
      })
    }
    if (spec.arp !== 'none') {
      const pattern = ARP_PATTERNS[spec.arp]
      const slot = pattern[stepIndex % 16]
      if (slot >= 0) {
        const scale = spec.arp === 'bell'
          ? PHRYG
          : spec.arp === 'pent'
            ? PENT
            : chord.tones
        const degree = scale[slot % scale.length] + Math.floor(slot / scale.length) * 12
        const octave = spec.arp === 'bell'
          ? 36
          : 24
        const note = (spec.arp === 'bell' || spec.arp === 'pent'
          ? 38
          : chord.root) + octave + degree
        if (spec.arp === 'bell') {
          tone(t, 1.6, hz(note), {
            type: 'sine',
            vol: 0.05,
            attack: 0.004,
            send: 0.6,
          })
          tone(t, 0.9, hz(note + 19), {
            type: 'sine',
            vol: 0.02,
            attack: 0.004,
            send: 0.4,
          })
        }
        else {
          tone(t, spec.arp === 'slow'
            ? 1.2
            : 0.18, hz(note), {
            type: spec.arp === 'slow'
              ? 'triangle'
              : 'square',
            vol: spec.arp === 'fast'
              ? 0.045
              : 0.05,
            lp: 3000,
            lpEnd: 900,
            send: 0.35,
          })
        }
      }
    }
    if (spec.theme && bar % 8 < 4) {
      for (const [at, degree, length] of HERO_BARS[bar % HERO_BARS.length]) {
        if (at !== stepIndex)
          continue
        const midi = degreeToMidi(degree) + 12
        // Cuivres : deux dents de scie désaccordées et l'octave en dessous.
        for (const [note, detune] of [
          [midi, -7],
          [midi, 7],
          [midi - 12, 0],
        ]) {
          tone(t, stepDur * length * 1.15, hz(note), {
            type: 'sawtooth',
            vol: 0.05,
            attack: 0.09,
            lp: 900,
            lpEnd: 2600,
            detune,
            send: 0.3,
          })
        }
      }
    }
    switch (spec.drums) {
      case 'epic':
        // Timbales au début de la mesure, roulement avant la reprise du thème.
        if (stepIndex === 0)
          tom(t, 73, 0.4)
        if (stepIndex === 10)
          tom(t, 55, 0.22)
        if (bar % 4 === 3 && stepIndex >= 12)
          tom(t, 73, 0.12 + (stepIndex - 12) * 0.07)
        break
      case 'heart':
        if (stepIndex === 0 || stepIndex === 3) {
          tom(t, 70, stepIndex === 0
            ? 0.35
            : 0.22)
        }
        break
      case 'four':
        if (stepIndex % 4 === 0)
          kick(t)
        if (stepIndex % 8 === 4)
          snare(t)
        if (stepIndex % 2 === 0) {
          hat(t, stepIndex % 4 === 2
            ? 0.07
            : 0.035)
        }
        break
      case 'war':
        if (stepIndex === 0 || stepIndex === 6 || stepIndex === 8 || stepIndex === 14) {
          tom(t, stepIndex === 0
            ? 62
            : 82, 0.55)
        }
        if (stepIndex === 12)
          snare(t, 0.2)
        break
      case 'break':
        if (stepIndex === 0 || stepIndex === 7 || stepIndex === 10)
          kick(t, 0.42)
        if (stepIndex === 4 || stepIndex === 12)
          snare(t, 0.2)
        hat(t, stepIndex % 2
          ? 0.035
          : 0.055)
        break
      default:
        break
    }
    if (spec.lead) {
      const note = LEAD_BARS[bar % LEAD_BARS.length][stepIndex]
      if (note >= 0) {
        const midi = degreeToMidi(note) + 12
        for (const detune of lite
          ? [-9, 9]
          : [-12, 0, 12]) {
          tone(t, stepDur * 1.8, hz(midi), {
            type: 'sawtooth',
            vol: 0.032,
            attack: 0.006,
            lp: 5200,
            lpEnd: 1800,
            detune,
            send: 0.4,
          })
        }
      }
      // Hors-temps : la basse pompe et les tuyaux du « drop » claquent.
      if (stepIndex % 4 === 2) {
        tone(t, stepDur * 1.5, hz(chord.root), {
          type: 'sawtooth',
          vol: 0.085,
          lp: 900,
          lpEnd: 300,
        })
      }
      // Roulement de caisse claire toutes les quatre mesures, avec montée de bruit.
      if (bar % 4 === 3 && stepIndex >= 8) {
        snare(t, 0.1 + (stepIndex - 8) * 0.025)
        if (stepIndex === 8) {
          hit(t, stepDur * 8, {
            type: 'bandpass',
            f: 500,
            fEnd: 8000,
            vol: 0.14,
            q: 1.2,
          })
        }
      }
      if (stepIndex === 0 && bar % 4 === 0)
        hit(t, 1.1, { type: 'highpass', f: 3000, vol: 0.14 })
    }
  }

  const timer = setInterval(() => {
    if (stopped)
      return
    // Après un blocage, on repart de maintenant : rejouer d'un coup les notes en
    // retard saturerait le son et aggraverait la saccade.
    if (nextTime < ctx.currentTime)
      nextTime = ctx.currentTime + 0.05
    while (nextTime < ctx.currentTime + lookahead) {
      const frenzyChange = pending !== null && (pending.startsWith('frenzy') || mood.startsWith('frenzy'))
      if (pending && (frenzyChange
        ? step % 4 === 0
        : step === 0)) {
        const crash = pending
        mood = crash
        pending = null
        mix.gain.setTargetAtTime(MOODS[mood].level, nextTime, 0.2)
        hit(nextTime, 1.4, {
          type: 'bandpass',
          f: 400,
          fEnd: 6000,
          vol: 0.12,
          q: 0.8,
        })
        tom(nextTime, 55, 0.5)
      }
      const spec = MOODS[mood]
      const stepDur = 60 / spec.bpm / 4
      const chord = spec.chords[bar % spec.chords.length]
      if (step === 0)
        playBar(spec, nextTime, chord, stepDur)
      playStep(spec, nextTime, step, chord, stepDur)
      nextTime += stepDur
      step = (step + 1) % 16
      if (step === 0)
        bar++
    }
  }, 120)

  return {
    setMood(next) {
      if (next !== mood && next !== pending)
        pending = next
    },
    setVolume(next) {
      master.gain.setTargetAtTime(next, ctx.currentTime, 0.3)
    },
    stop() {
      stopped = true
      clearInterval(timer)
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.4)
      setTimeout(() => master.disconnect(), 2500)
    },
  }
}
