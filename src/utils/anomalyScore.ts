/**
 * Son de la cinématique de l'anomalie, entièrement synthétisé (aucun fichier).
 *
 * La musique (« tragédie » : nappe, basse, percussions, ostinato et le thème de
 * quatre notes de Mairiousse) passe par le réglage de la musique ; les bruitages
 * (voix, notifications, roulements tenus) par celui des effets. Tout est compté
 * en temps à 96 à la minute, comme la mise en scène : les images et les notes
 * tombent ensemble. Chaque scène a ses propres bus, qu'un changement de scène
 * coupe net.
 */
export const ANOMALY_BPM = 96
export const BEAT_SECONDS = 60 / ANOMALY_BPM

export interface ToneOptions {
  type?: OscillatorType
  vol?: number
  attack?: number
  cutoff?: number
  wet?: number
  /** Note d'arrivée (MIDI) d'un glissando. */
  to?: number
  detune?: number
}

export interface AnomalyScore {
  /** Coupe tout ce qui joue et repart sur une nouvelle scène. */
  cut: () => void
  /** `bars` mesures de musique, d'intensité 1 à 4, à partir de `fromBeat`. */
  music: (bars: number, level: number, firstChord?: number, fromBeat?: number) => void
  /** Impact : coup sourd et souffle. */
  boom: () => void
  /** Montée de bruit sur `beats` temps. */
  riser: (beats: number) => void
  /** Note de bruitage (numéro MIDI), `at` en secondes. */
  tone: (midi: number, seconds: number, options?: ToneOptions, at?: number) => void
  kick: (vol?: number, at?: number) => void
  snare: (vol?: number, at?: number) => void
  noise: (seconds: number, vol: number, frequency: number, type?: BiquadFilterType) => void
  /** Coupe en douceur et libère tout. */
  stop: (fadeSeconds?: number) => void
}

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12)
const BEAT = BEAT_SECONDS
const BAR = BEAT * 4

/** Thème de Mairiousse : [temps, note, durée en temps]. */
const HOOK = [
  [0, 62, 1],
  [1, 69, 1],
  [2, 70, 1.5],
  [3.5, 69, 0.5],
] as const
/** Ré mineur : ré, si bémol, sol mineur, la. */
const CHORDS = [
  [38, 50, 57, 62, 65],
  [34, 46, 53, 58, 62],
  [31, 43, 50, 55, 58],
  [33, 45, 49, 57, 61],
] as const

interface Channel {
  master: GainNode
  verb: ConvolverNode
  bus: GainNode
}

export function createAnomalyScore(
  ctx: AudioContext,
  destination: AudioNode,
  musicVolume: () => number,
  sfxVolume: () => number,
): AnomalyScore {
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -16
  comp.connect(destination)

  // Réverbération : réponse impulsionnelle de bruit qui s'éteint.
  const length = Math.floor(ctx.sampleRate * 2.4)
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const data = impulse.getChannelData(c)
    for (let i = 0; i < length; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2.6
  }

  function channel(volume: number): Channel {
    const master = ctx.createGain()
    master.gain.value = volume
    master.connect(comp)
    const verb = ctx.createConvolver()
    verb.buffer = impulse
    const wetGain = ctx.createGain()
    wetGain.gain.value = 0.3
    verb.connect(wetGain)
    wetGain.connect(master)
    const bus = ctx.createGain()
    bus.connect(master)
    return { master, verb, bus }
  }

  const music = channel(1.6 * musicVolume())
  const sfx = channel(1.15 * sfxVolume())
  const sources = new Set<AudioScheduledSourceNode>()
  let stopped = false

  function play(node: AudioScheduledSourceNode, at: number, until?: number) {
    sources.add(node)
    node.onended = () => sources.delete(node)
    node.start(at)
    if (until)
      node.stop(until)
  }

  function voice(out: Channel, midi: number, at: number, dur: number, options: ToneOptions = {}) {
    const { type = 'sawtooth', vol = 0.08, attack = 0.01, cutoff = 2500, wet = 0.25, to, detune = 0 } = options
    const t = ctx.currentTime + Math.max(0, at)
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(mtof(midi), t)
    osc.detune.value = detune
    if (to !== undefined)
      osc.frequency.exponentialRampToValueAtTime(mtof(to), t + dur)
    filter.type = 'lowpass'
    filter.frequency.value = cutoff
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(vol, t + attack)
    gain.gain.setTargetAtTime(0.0001, t + Math.max(attack, dur * 0.6), dur * 0.15)
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(out.bus)
    if (wet) {
      const send = ctx.createGain()
      send.gain.value = wet
      gain.connect(send)
      send.connect(out.verb)
    }
    play(osc, t, t + dur + 0.2)
  }

  function hiss(out: Channel, at: number, dur: number, vol: number, frequency: number, type: BiquadFilterType = 'lowpass', swell = false, to?: number) {
    const t = ctx.currentTime + Math.max(0, at)
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) {
      const p = i / data.length
      data[i] = (Math.random() * 2 - 1) * (swell
        ? p ** 2
        : (1 - p) ** 1.5)
    }
    const source = ctx.createBufferSource()
    source.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.setValueAtTime(frequency, t)
    if (to)
      filter.frequency.exponentialRampToValueAtTime(to, t + dur)
    const gain = ctx.createGain()
    gain.gain.value = vol
    source.connect(filter)
    filter.connect(gain)
    gain.connect(out.bus)
    play(source, t)
  }

  function kickOn(out: Channel, at: number, vol: number) {
    voice(out, 43, at, 0.35, {
      type: 'sine',
      vol,
      attack: 0.004,
      to: 24,
      wet: 0.1,
    })
    hiss(out, at, 0.05, vol * 0.25, 900)
  }

  function snareOn(out: Channel, at: number, vol: number) {
    hiss(out, at, 0.16, vol, 1800, 'highpass')
    voice(out, 55, at, 0.09, { type: 'triangle', vol: vol * 0.6, wet: 0 })
  }

  /** Une mesure : l'intensité ajoute basse et grosse caisse, puis ostinato, puis chœur. */
  function bar(at: number, index: number, level: number) {
    const chord = CHORDS[index % CHORDS.length]
    chord.slice(1).forEach((m, i) => {
      voice(music, m, at, BAR, {
        vol: 0.03,
        attack: 0.35,
        cutoff: 1300,
        wet: 0.7,
        detune: i * 5 - 8,
      })
      voice(music, m, at, BAR, {
        vol: 0.022,
        attack: 0.4,
        cutoff: 1100,
        wet: 0.7,
        detune: 9 - i * 4,
      })
    })
    if (level > 1) {
      for (let i = 0; i < 8; i++)
        voice(music, chord[0], at + i * BEAT / 2, BEAT * 0.42, { vol: 0.13, cutoff: 320 + level * 90, wet: 0.05 })
      for (let b = 0; b < 4; b++)
        kickOn(music, at + b * BEAT, b ? 0.35 : 0.6)
    }
    if (level > 2) {
      for (let i = 0; i < 16; i++)
        voice(music, chord[1 + (i % 4)] + 12, at + i * BEAT / 4, BEAT / 3, { vol: 0.028, cutoff: 1800 + i * 90 })
      snareOn(music, at + BEAT, 0.22)
      snareOn(music, at + 3 * BEAT, 0.22)
    }
    for (const [b, m, d] of HOOK) {
      voice(music, m + (level > 3
        ? 12
        : 0), at + b * BEAT, d * BEAT, {
        type: level > 2
          ? 'sawtooth'
          : 'triangle',
        vol: level > 2
          ? 0.075
          : 0.1,
        attack: 0.03,
        cutoff: 2600,
        wet: 0.6,
      })
    }
    if (level > 3) {
      for (const m of chord.slice(2)) {
        voice(music, m + 12, at, BAR, {
          vol: 0.03,
          attack: 0.5,
          cutoff: 1500,
          wet: 0.9,
          detune: 12,
        })
      }
      for (let i = 0; i < 8; i++)
        hiss(music, at + i * BEAT / 2 + BEAT / 4, 0.04, 0.05, 7000, 'highpass')
    }
  }

  function dropBuses() {
    const old = [music.bus, sfx.bus]
    const oldSources = [...sources]
    sources.clear()
    for (const bus of old)
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.02)
    setTimeout(() => {
      for (const source of oldSources) {
        try {
          source.stop()
        }
        catch {}
      }
      old.forEach(bus => bus.disconnect())
    }, 150)
  }

  return {
    cut() {
      if (stopped)
        return
      dropBuses()
      for (const out of [music, sfx]) {
        out.bus = ctx.createGain()
        out.bus.connect(out.master)
      }
    },
    music(bars, level, firstChord = 0, fromBeat = 0) {
      for (let i = 0; i < bars; i++)
        bar(fromBeat * BEAT + i * BAR, firstChord + i, level)
    },
    boom() {
      voice(music, 38, 0, 2.2, {
        type: 'sine',
        vol: 0.8,
        attack: 0.004,
        to: 22,
        wet: 0.5,
      })
      hiss(music, 0, 1.8, 0.35, 1400)
    },
    riser(beats) {
      hiss(music, 0, beats * BEAT, 0.3, 300, 'bandpass', true, 8000)
    },
    tone(midi, seconds, options, at = 0) {
      voice(sfx, midi, at, seconds, options)
    },
    kick(vol = 0.55, at = 0) {
      kickOn(sfx, at, vol)
    },
    snare(vol = 0.2, at = 0) {
      snareOn(sfx, at, vol)
    },
    noise(seconds, vol, frequency, type) {
      hiss(sfx, 0, seconds, vol, frequency, type)
    },
    stop(fadeSeconds = 1.5) {
      if (stopped)
        return
      stopped = true
      const t = ctx.currentTime
      for (const { master } of [music, sfx]) {
        master.gain.cancelScheduledValues(t)
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t)
        master.gain.exponentialRampToValueAtTime(0.0001, t + fadeSeconds)
      }
      setTimeout(() => {
        dropBuses()
        comp.disconnect()
      }, fadeSeconds * 1000)
    },
  }
}
