/**
 * Musique épique de la cinématique de l'anomalie, entièrement synthétisée
 * (aucun fichier) : nappe, basse, ostinato, taiko, montées et impacts. Elle
 * suit des « sections » (une par scène) pilotées depuis la séquence.
 *
 * Tonalité de ré mineur, 76 bpm. Une mesure est planifiée un peu à l'avance
 * sur l'horloge audio, la section en cours décide de ce qu'on y met.
 */

/** Ce qui joue dans une section. */
export interface ScoreSection {
  /** Nappe (0 à 1). */
  pad: number
  /** Basse (0 = absente, 1 = pulsée en noires, 2 = croches). */
  bass: 0 | 1 | 2
  /** Ostinato (0 = absent, 1 = croches lentes, 2 = doubles-croches). */
  arp: 0 | 1 | 2
  /** Percussions (0 = aucune, 1 = battement de cœur, 2 = marche, 3 = plein). */
  drums: 0 | 1 | 2 | 3
  /** Mélodie. */
  lead: boolean
  /** Chœur synthétique. */
  choir: boolean
  /** Grille d'accords : sombre (ré-sib-sol-la) ou épique (ré-sib-fa-do). */
  prog: 'dark' | 'epic'
}

export interface AnomalyScore {
  /** Change de section (à appeler à chaque scène). */
  section: (s: ScoreSection) => void
  /** Impact : coup sourd + souffle. */
  hit: (power?: number) => void
  /** Montée de bruit sur `seconds` secondes. */
  riser: (seconds: number) => void
  /** Coupe en douceur. */
  stop: (fadeSeconds?: number) => void
}

const BPM = 76
const BEAT = 60 / BPM
const BAR = BEAT * 4

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12)

/** Accords : [fondamentale basse, tierce/quinte...] en notes MIDI. */
const CHORDS = {
  dark: [
    [38, 50, 57, 62, 65],
    [34, 46, 53, 58, 62],
    [31, 43, 50, 55, 58],
    [33, 45, 52, 57, 61],
  ],
  epic: [
    [38, 50, 57, 62, 65],
    [34, 46, 53, 58, 62],
    [41, 53, 57, 60, 65],
    [36, 48, 55, 60, 64],
  ],
} as const

/** Motif de mélodie par accord (degrés en MIDI, 0 = silence), sur 4 temps. */
const LEAD = {
  dark: [
    [74, 0, 77, 76],
    [74, 0, 70, 0],
    [67, 0, 70, 69],
    [69, 0, 73, 0],
  ],
  epic: [
    [81, 0, 77, 79],
    [77, 0, 74, 0],
    [77, 0, 81, 84],
    [79, 0, 76, 0],
  ],
} as const

export function createAnomalyScore(ctx: AudioContext, destination: AudioNode, volume: () => number): AnomalyScore {
  const master = ctx.createGain()
  master.gain.value = 0.0001
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -18
  comp.ratio.value = 4
  master.connect(comp)
  comp.connect(destination)

  // Réverbération : réponse impulsionnelle de bruit qui s'éteint sur 2,8 s.
  const verb = ctx.createConvolver()
  const len = Math.floor(ctx.sampleRate * 2.8)
  const ir = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c)
    for (let i = 0; i < len; i++)
      d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.4
  }
  verb.buffer = ir
  const verbGain = ctx.createGain()
  verbGain.gain.value = 0.38
  verb.connect(verbGain)
  verbGain.connect(master)

  function out(node: AudioNode, wet = 0.4) {
    node.connect(master)
    const send = ctx.createGain()
    send.gain.value = wet
    node.connect(send)
    send.connect(verb)
  }

  const level = () => 0.9 * volume()
  master.gain.setTargetAtTime(Math.max(0.0001, level()), ctx.currentTime, 0.8)

  let current: ScoreSection = {
    pad: 0,
    bass: 0,
    arp: 0,
    drums: 0,
    lead: false,
    choir: false,
    prog: 'dark',
  }
  let bar = 0
  let nextBar = ctx.currentTime + 0.15
  let stopped = false
  const sources: AudioScheduledSourceNode[] = []

  function track(node: AudioScheduledSourceNode) {
    sources.push(node)
    node.onended = () => {
      const i = sources.indexOf(node)
      if (i >= 0)
        sources.splice(i, 1)
    }
  }

  function voice(freq: number, t: number, dur: number, opts: {
    type?: OscillatorType
    vol?: number
    attack?: number
    cutoff?: number
    detune?: number
    wet?: number
  } = {}) {
    const { type = 'sawtooth', vol = 0.1, attack = 0.02, cutoff = 2000, detune = 0, wet = 0.4 } = opts
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq
    osc.detune.value = detune
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(cutoff, t)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(vol, t + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(filter)
    filter.connect(gain)
    out(gain, wet)
    osc.start(t)
    osc.stop(t + dur + 0.05)
    track(osc)
  }

  function noiseBurst(t: number, dur: number, vol: number, cutoff: number, type: BiquadFilterType = 'lowpass') {
    const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate)
    const d = buffer.getChannelData(0)
    for (let i = 0; i < d.length; i++)
      d[i] = (Math.random() * 2 - 1) * (1 - i / d.length)
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = cutoff
    const g = ctx.createGain()
    g.gain.value = vol
    src.connect(f)
    f.connect(g)
    out(g, 0.3)
    src.start(t)
    track(src)
  }

  function taiko(t: number, power: number) {
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(130, t)
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.35)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.7 * power, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9)
    osc.connect(g)
    out(g, 0.5)
    osc.start(t)
    osc.stop(t + 1)
    track(osc)
    noiseBurst(t, 0.12, 0.25 * power, 900)
  }

  function scheduleBar(t: number) {
    const s = current
    const chord = CHORDS[s.prog][bar % 4]
    const root = chord[0]
    if (s.pad > 0) {
      for (const [k, m] of chord.slice(1).entries()) {
        voice(mtof(m), t, BAR + 0.6, {
          vol: 0.045 * s.pad,
          attack: 1.1,
          cutoff: 700 + s.pad * 900,
          detune: (k - 1.5) * 6,
          wet: 0.7,
        })
        voice(mtof(m), t, BAR + 0.6, {
          vol: 0.03 * s.pad,
          attack: 1.2,
          cutoff: 600 + s.pad * 800,
          detune: (k - 1.5) * -7,
          wet: 0.7,
        })
      }
    }
    if (s.bass) {
      const steps = s.bass === 2
        ? 8
        : 4
      for (let i = 0; i < steps; i++) {
        const at = t + i * (BAR / steps)
        voice(mtof(root), at, BAR / steps * 0.9, {
          type: 'sawtooth',
          vol: 0.16,
          attack: 0.01,
          cutoff: 260,
          wet: 0.1,
        })
        voice(mtof(root - 12), at, BAR / steps * 0.95, {
          type: 'sine',
          vol: 0.2,
          attack: 0.01,
          wet: 0,
        })
      }
    }
    if (s.arp) {
      const steps = s.arp === 2
        ? 16
        : 8
      const notes = [
        chord[1],
        chord[2],
        chord[3],
        chord[4],
        chord[3],
        chord[2],
      ]
      for (let i = 0; i < steps; i++) {
        const m = notes[i % notes.length] + (i % 8 === 7
          ? 12
          : 0)
        voice(mtof(m + 12), t + i * (BAR / steps), BAR / steps * 1.6, {
          type: 'sawtooth',
          vol: s.arp === 2
            ? 0.045
            : 0.05,
          attack: 0.005,
          cutoff: 1500 + (i % 4) * 300,
          wet: 0.45,
        })
      }
    }
    if (s.drums === 1) {
      taiko(t, 0.35)
      taiko(t + BEAT * 0.55, 0.22)
      taiko(t + BEAT * 2, 0.35)
      taiko(t + BEAT * 2.55, 0.22)
    }
    else if (s.drums >= 2) {
      for (let b = 0; b < 4; b++) {
        taiko(t + b * BEAT, b === 0
          ? 0.9
          : 0.55)
      }
      if (s.drums === 3) {
        for (let b = 0; b < 8; b++) {
          noiseBurst(t + b * BEAT / 2 + BEAT / 4, 0.06, 0.06, 6000, 'highpass')
        }
        taiko(t + BEAT * 3.5, 0.5)
      }
    }
    if (s.lead) {
      const motif = LEAD[s.prog][bar % 4]
      motif.forEach((m, i) => {
        if (m) {
          voice(mtof(m), t + i * BEAT, BEAT * 1.8, {
            type: 'triangle',
            vol: 0.11,
            attack: 0.03,
            cutoff: 3200,
            wet: 0.6,
          })
        }
      })
    }
    if (s.choir) {
      for (const m of [chord[2], chord[3], chord[4]]) {
        voice(mtof(m + 12), t, BAR + 0.4, {
          type: 'sawtooth',
          vol: 0.03,
          attack: 0.9,
          cutoff: 1300,
          detune: 9,
          wet: 0.9,
        })
        voice(mtof(m + 12), t, BAR + 0.4, {
          type: 'sawtooth',
          vol: 0.03,
          attack: 0.9,
          cutoff: 1300,
          detune: -9,
          wet: 0.9,
        })
      }
    }
  }

  const timer = setInterval(() => {
    if (stopped)
      return
    while (nextBar < ctx.currentTime + 1.3) {
      scheduleBar(nextBar)
      nextBar += BAR
      bar++
    }
  }, 220)

  return {
    section(s) {
      current = s
    },
    hit(power = 1) {
      const t = ctx.currentTime
      taiko(t, Math.min(1.3, power))
      voice(mtof(26), t, 2.4, {
        type: 'sine',
        vol: 0.5 * power,
        attack: 0.005,
        wet: 0.3,
      })
      noiseBurst(t, 1.6, 0.22 * power, 1800)
    },
    riser(seconds) {
      const t = ctx.currentTime
      const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate)
      const d = buffer.getChannelData(0)
      for (let i = 0; i < d.length; i++)
        d[i] = Math.random() * 2 - 1
      const src = ctx.createBufferSource()
      src.buffer = buffer
      const f = ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.Q.value = 2
      f.frequency.setValueAtTime(300, t)
      f.frequency.exponentialRampToValueAtTime(7000, t + seconds)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.28, t + seconds)
      g.gain.linearRampToValueAtTime(0, t + seconds + 0.05)
      src.connect(f)
      f.connect(g)
      out(g, 0.3)
      src.start(t)
      track(src)
    },
    stop(fadeSeconds = 1.5) {
      if (stopped)
        return
      stopped = true
      clearInterval(timer)
      const t = ctx.currentTime
      master.gain.cancelScheduledValues(t)
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t)
      master.gain.exponentialRampToValueAtTime(0.0001, t + fadeSeconds)
      setTimeout(() => {
        sources.forEach((s) => {
          try {
            s.stop()
          }
          catch {}
        })
        master.disconnect()
      }, fadeSeconds * 1000 + 200)
    },
  }
}
