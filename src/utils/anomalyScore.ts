/**
 * Son de la cinématique de l'anomalie, entièrement synthétisé (aucun fichier).
 *
 * Deux tranches : la musique (« tragédie » : nappe, basse, percussions, ostinato
 * et le thème de quatre notes de Mairiousse, impacts compris) et les bruitages
 * (voix, notifications…). `mix` règle leur niveau scène par scène, `duck` efface
 * la musique sous une voix, puis un limiteur empêche toute saturation. Tout est
 * compté en temps à 96 à la minute, comme la mise en scène : les images et les
 * notes tombent ensemble. Un changement de scène coupe tout net.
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
  /** Voix passée dans une radio : ne garde que la bande autour de cette fréquence. */
  band?: number
}

export interface AnomalyScore {
  /** Niveaux de la scène, en dB : musique et bruitages. */
  mix: (musicDb: number, sfxDb: number) => void
  /** Baisse la musique pendant `seconds`, le temps d'une réplique. */
  duck: (seconds: number) => void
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
  /** Fanfare de victoire en ré majeur, ska à toute allure. */
  anthem: () => void
  /** Montée des poings, jouée tant qu'on tient, à partir du temps `fromBeat`. */
  rise: (fromBeat: number) => void
  /** On lâche : la montée s'étouffe. */
  fall: () => void
  /** Mesure de cuivres qui lance la fanfare. */
  fill: () => void
  /** La foule qui chante « oh » (ou crie « hé »). */
  chant: (midi: number, seconds: number, vol?: number, vowel?: 'oh' | 'hey', at?: number) => void
  /** Claquements de mains. */
  clap: (vol?: number, at?: number) => void
  /** Friture de radio qui cherche sa fréquence. */
  radio: (seconds: number, vol?: number) => void
  /** Coupe en douceur et libère tout. */
  stop: (fadeSeconds?: number) => void
}

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12)
const BEAT = BEAT_SECONDS
const BAR = BEAT * 4
/** Niveaux de référence des deux tranches, corrigés en dB par scène. */
const MUSIC_GAIN = 0.8
const SFX_GAIN = 0.8
/** Ce qui reste de la musique pendant qu'un personnage parle. */
const DUCKED = 0.5
/** Avance d'écriture des mesures, en secondes. */
const LOOKAHEAD = 1.2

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

/** Fanfare finale, en ré majeur : ré, la, si mineur, sol. */
const ANTHEM_CHORDS = [
  [38, 45, 62, 66, 69],
  [33, 40, 61, 64, 69],
  [35, 42, 62, 66, 71],
  [31, 38, 62, 67, 71],
] as const
/** Mélodie de la fanfare, mesure par mesure : [temps, note, durée en temps]. */
const ANTHEM_LEAD = [
  [
    [0, 74, 0.5],
    [0.5, 76, 0.5],
    [1, 78, 1],
    [2, 81, 1.5],
    [3.5, 78, 0.5],
  ],
  [
    [0, 76, 1],
    [1, 73, 0.5],
    [1.5, 76, 0.5],
    [2, 81, 2],
  ],
  [
    [0, 78, 0.5],
    [0.5, 79, 0.5],
    [1, 78, 1],
    [2, 74, 1.5],
    [3.5, 76, 0.5],
  ],
  [
    [0, 79, 1],
    [1, 78, 0.5],
    [1.5, 76, 0.5],
    [2, 74, 1],
    [3, 76, 1],
  ],
  [
    [0, 81, 0.5],
    [0.5, 83, 0.5],
    [1, 81, 1],
    [2, 86, 1.5],
    [3.5, 81, 0.5],
  ],
  [
    [0, 85, 1],
    [1, 81, 0.5],
    [1.5, 76, 0.5],
    [2, 81, 2],
  ],
  [
    [0, 83, 0.5],
    [0.5, 81, 0.5],
    [1, 78, 1],
    [2, 83, 1.5],
    [3.5, 81, 0.5],
  ],
  [
    [0, 79, 0.5],
    [0.5, 81, 0.5],
    [1, 83, 1],
    [2, 85, 1],
    [3, 88, 1],
  ],
] as const

/** Fanfare courte : l'entrée, la reprise avec la foule, puis la montée. */
const ANTHEM_SHORT = [0, 1, 4, 5, 7]

export const ANTHEM_BARS = ANTHEM_SHORT.length
/** Durée de la montée : une fois au bout, sa dernière mesure tourne en boucle. */
export const RISE_BEATS = 12
const RISE_BARS = RISE_BEATS / 4
/** Appel de cuivres de la montée : [temps, demi-tons depuis la tonique, durée]. */
const RISE_LEAD = [
  [0, 0, 0.5],
  [0.5, 4, 0.5],
  [1, 7, 1],
  [2, 12, 1.5],
  [3.5, 7, 0.5],
] as const

/** Morceaux calculés d'avance, pour que le téléphone n'ait plus qu'à les lire. */
type Track = 'rise' | 'fill' | 'anthem'
/** Durée de chaque morceau, en secondes, écho compris. */
const TRACK_SECONDS: Record<Track, number> = {
  rise: RISE_BARS * BAR,
  fill: BAR + 0.6,
  anthem: ANTHEM_BARS * BAR + 3,
}

/** Niveau de lecture : la fête ne doit pas sonner plus bas que la montée qui la précède. */
const TRACK_GAIN: Record<Track, number> = { rise: 1, fill: 1.1, anthem: 2 }

interface Channel {
  master: GainNode
  verb: ConvolverNode
  bus: GainNode
}

export function createAnomalyScore(
  ctx: BaseAudioContext,
  destination: AudioNode,
  /** Écho court et mono, pour les téléphones. */
  light = false,
  /** Écrit tout d'un coup, sans compresseur : pour calculer un morceau d'avance. */
  offline = false,
  /** Calcule d'avance la montée et la fanfare (inutile hors de la cinématique de l'anomalie). */
  precompute = true,
): AnomalyScore {
  // Colle du mixage, puis limiteur : rien ne sature, même sur la fête.
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -18
  comp.ratio.value = 2.5
  comp.knee.value = 12
  comp.attack.value = 0.01
  comp.release.value = 0.2
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -6
  limiter.ratio.value = 20
  limiter.knee.value = 0
  limiter.attack.value = 0.001
  limiter.release.value = 0.12
  const master = ctx.createGain()
  master.gain.value = 0.75
  comp.connect(limiter)
  limiter.connect(master)
  master.connect(destination)
  /** La musique passe par ici pour s'effacer sous les voix. */
  const ducker = ctx.createGain()
  ducker.connect(offline
    ? destination
    : comp)

  // Réverbération : réponse impulsionnelle de bruit qui s'éteint.
  const length = Math.floor(ctx.sampleRate * (light
    ? 1.2
    : 2.4))
  const sides = light
    ? 1
    : 2
  const impulse = ctx.createBuffer(sides, length, ctx.sampleRate)
  for (let c = 0; c < sides; c++) {
    const data = impulse.getChannelData(c)
    for (let i = 0; i < length; i++)
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2.6
  }

  function channel(volume: number, output: AudioNode): Channel {
    const master = ctx.createGain()
    master.gain.value = volume
    master.connect(output)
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

  const music = channel(offline
    ? 1
    : MUSIC_GAIN, ducker)
  const sfx = channel(SFX_GAIN, comp)
  const sources = new Set<AudioScheduledSourceNode>()
  let stopped = false
  /**
   * Mesures à venir, à l'heure du contexte. Programmer une fanfare entière d'un
   * coup crée des centaines de nœuds : on ne pose que la seconde qui vient.
   */
  let upcoming: Array<{ time: number, write: (at: number) => void }> = []
  let pump: ReturnType<typeof setInterval> | undefined

  function writeDue() {
    const now = ctx.currentTime
    const due = upcoming.filter(part => part.time < now + LOOKAHEAD)
    upcoming = upcoming.filter(part => part.time >= now + LOOKAHEAD)
    due.forEach(part => part.write(part.time - now))
    if (!upcoming.length) {
      clearInterval(pump)
      pump = undefined
    }
  }
  function schedule(parts: Array<[at: number, write: (at: number) => void]>) {
    if (offline) {
      parts.forEach(([at, write]) => write(at))
      return
    }
    const now = ctx.currentTime
    upcoming.push(...parts.map(([at, write]) => ({ time: now + at, write })))
    pump ??= setInterval(writeDue, 200)
    writeDue()
  }

  /** `tail` : les nœuds de la note, débranchés dès qu'elle se tait. */
  function play(node: AudioScheduledSourceNode, at: number, tail: AudioNode[], until?: number) {
    sources.add(node)
    node.onended = () => {
      sources.delete(node)
      tail.forEach(n => n.disconnect())
    }
    node.start(at)
    if (until)
      node.stop(until)
  }

  function voice(out: Channel, midi: number, at: number, dur: number, options: ToneOptions = {}) {
    const { type = 'sawtooth', vol = 0.08, attack = 0.01, cutoff = 2500, wet = 0.25, to, detune = 0, band } = options
    const t = ctx.currentTime + Math.max(0, at)
    const osc = ctx.createOscillator()
    const filter = ctx.createBiquadFilter()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(mtof(midi), t)
    osc.detune.value = detune
    if (to !== undefined)
      osc.frequency.exponentialRampToValueAtTime(mtof(to), t + dur)
    filter.type = band
      ? 'bandpass'
      : 'lowpass'
    filter.frequency.value = band ?? cutoff
    filter.Q.value = band
      ? 2.5
      : 1
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(vol, t + attack)
    gain.gain.setTargetAtTime(0.0001, t + Math.max(attack, dur * 0.6), dur * 0.15)
    osc.connect(filter)
    filter.connect(gain)
    gain.connect(out.bus)
    const tail: AudioNode[] = [gain]
    if (wet) {
      const send = ctx.createGain()
      send.gain.value = wet
      gain.connect(send)
      send.connect(out.verb)
      tail.push(send)
    }
    play(osc, t, tail, t + dur + 0.2)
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
    play(source, t, [gain])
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

  /** Plusieurs voix désaccordées, filtrées comme une bouche qui s'ouvre. */
  function crowdOn(out: Channel, at: number, midi: number, dur: number, vol: number, vowel: 'oh' | 'hey') {
    const t = ctx.currentTime + Math.max(0, at)
    const [from, to] = vowel === 'oh'
      ? [450, 800]
      : [700, 1900]
    for (const detune of [-22, -9, 0, 11, 24]) {
      const osc = ctx.createOscillator()
      const filter = ctx.createBiquadFilter()
      const gain = ctx.createGain()
      osc.type = 'sawtooth'
      osc.frequency.value = mtof(midi)
      osc.detune.value = detune
      filter.type = 'bandpass'
      filter.Q.value = 4
      filter.frequency.setValueAtTime(from, t)
      filter.frequency.linearRampToValueAtTime(to, t + dur * 0.4)
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.05)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
      osc.connect(filter)
      filter.connect(gain)
      gain.connect(out.bus)
      const send = ctx.createGain()
      send.gain.value = 0.5
      gain.connect(send)
      send.connect(out.verb)
      play(osc, t, [gain, send], t + dur + 0.1)
    }
  }

  function clapOn(out: Channel, at: number, vol: number) {
    for (const d of [0, 0.012, 0.026])
      hiss(out, at + d, 0.09, vol, 1500, 'bandpass')
  }

  /**
   * Une mesure de fanfare : batterie doublée (poum-tchak à 192), basse qui
   * alterne, guitare ska à contretemps, cuivres, et la foule dès la reprise.
   */
  function anthemBar(at: number, index: number) {
    const [root, fifth, ...chord] = ANTHEM_CHORDS[index % 4]
    for (let b = 0; b < 4; b++) {
      const t = at + b * BEAT
      kickOn(music, t, 0.6)
      snareOn(music, t + BEAT / 2, 0.24)
      clapOn(music, t + BEAT / 2, 0.22)
      voice(music, root, t, BEAT * 0.45, {
        type: 'square',
        vol: 0.12,
        cutoff: 520,
        wet: 0,
      })
      voice(music, fifth, t + BEAT / 2, BEAT * 0.4, {
        type: 'square',
        vol: 0.1,
        cutoff: 520,
        wet: 0,
      })
      for (const o of [0.25, 0.75]) {
        hiss(music, t + o * BEAT, 0.05, 0.09, 7500, 'highpass')
        for (const m of chord) {
          voice(music, m, t + o * BEAT, 0.09, {
            type: 'square',
            vol: 0.035,
            cutoff: 3200,
            wet: 0.15,
          })
        }
      }
    }
    for (const [b, m, d] of ANTHEM_LEAD[index % 8]) {
      const t = at + b * BEAT
      // Deux trompettes désaccordées et un trombone à l'octave.
      voice(music, m, t, d * BEAT * 0.92, {
        vol: 0.075,
        attack: 0.02,
        cutoff: 3800,
        wet: 0.35,
        detune: -6,
      })
      voice(music, m, t, d * BEAT * 0.92, {
        vol: 0.055,
        attack: 0.03,
        cutoff: 3000,
        wet: 0.35,
        detune: 7,
      })
      voice(music, m - 12, t, d * BEAT * 0.92, {
        vol: 0.05,
        attack: 0.03,
        cutoff: 1500,
        wet: 0.3,
      })
      if (index > 3)
        crowdOn(music, t, m - 12, d * BEAT, 0.06, 'oh')
    }
    crowdOn(music, at + 3.5 * BEAT, 69, 0.22, 0.12, 'hey')
  }

  /**
   * Une mesure de la montée : le rythme et les cuivres dès l'appui, la batterie
   * et la foule à la deuxième, tout le monde à la troisième, un ton plus haut
   * chaque fois.
   */
  function riseBar(at: number, index: number) {
    const root = 38 + index * 2
    for (let b = 0; b < 4; b++) {
      const t = at + b * BEAT
      kickOn(music, t, 0.7)
      for (const [o, m] of [
        [0, root],
        [0.5, root + 12],
      ]) {
        voice(music, m, t + o * BEAT, BEAT * 0.42, {
          type: 'square',
          vol: 0.12,
          cutoff: 560,
          wet: 0,
        })
      }
      for (const m of [root + 24, root + 28, root + 31]) {
        voice(music, m, t + BEAT / 2, 0.1, {
          type: 'square',
          vol: 0.045,
          cutoff: 3200,
          wet: 0.15,
        })
      }
      if (index > 0) {
        snareOn(music, t + BEAT / 2, 0.24)
        clapOn(music, t + BEAT / 2, 0.2)
      }
      if (index > 1)
        crowdOn(music, t + BEAT / 2, root + 36, 0.2, 0.09, 'hey')
    }
    for (const [b, m, d] of RISE_LEAD) {
      const t = at + b * BEAT
      for (const detune of [-6, 7]) {
        voice(music, root + 36 + m, t, d * BEAT * 0.92, {
          vol: 0.065,
          attack: 0.02,
          cutoff: 2600 + index * 600,
          wet: 0.3,
          detune,
        })
      }
      if (index > 0)
        crowdOn(music, t, root + 24 + m, d * BEAT, 0.06, 'oh')
    }
    if (index === RISE_BARS - 1) {
      for (let i = 0; i < 8; i++)
        snareOn(music, at + (2 + i / 4) * BEAT, 0.08 + i * 0.02)
    }
  }

  /** Accord final, tous ensemble, net. */
  function finale(at: number) {
    for (const m of [38, 50, 62, 66, 69, 74, 78, 86])
      voice(music, m, at, 1.1, { vol: 0.07, cutoff: 3600, wet: 0.6 })
    kickOn(music, at, 0.8)
    snareOn(music, at, 0.35)
    hiss(music, at, 1.6, 0.16, 5000, 'highpass')
    crowdOn(music, at, 74, 0.6, 0.14, 'hey')
  }

  const tracks: Partial<Record<Track, AudioBuffer>> = {}
  /** La montée en cours, sur son propre volume pour pouvoir s'étouffer. */
  let rising: GainNode | null = null

  /** Écrit un morceau note par note. */
  function write(track: Track, from = 0) {
    if (track === 'rise') {
      // En direct, on prévoit large : rien ne dit quand le bouton sera lâché.
      const bars = offline
        ? RISE_BARS
        : RISE_BARS * 3
      const first = Math.floor(from / 4)
      schedule(Array.from({ length: bars - first }, (_, i) => [
        i * BAR,
        at => riseBar(at, Math.min(first + i, RISE_BARS - 1)),
      ]))
    }
    else if (track === 'fill') {
      schedule([
        [
          0,
          at => anthemBar(at, 7),
        ],
      ])
    }
    else {
      schedule([
        ...ANTHEM_SHORT.map((index, i): [number, (at: number) => void] => [
          i * BAR,
          at => anthemBar(at, index),
        ]),
        [ANTHEM_BARS * BAR, finale],
      ])
    }
  }

  /** Lit un morceau préparé ; s'il n'est pas prêt, il est écrit en direct. */
  function playTrack(track: Track, from = 0) {
    const buffer = tracks[track]
    if (!buffer) {
      write(track, from)
      return
    }
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    source.buffer = buffer
    gain.gain.value = TRACK_GAIN[track]
    if (track === 'rise') {
      source.loop = true
      source.loopStart = (RISE_BARS - 1) * BAR
      source.loopEnd = RISE_BARS * BAR
      rising = gain
    }
    source.connect(gain)
    gain.connect(music.bus)
    sources.add(source)
    source.onended = () => {
      sources.delete(source)
      gain.disconnect()
    }
    source.start(ctx.currentTime, from * BEAT)
  }

  async function prepare() {
    if (typeof OfflineAudioContext === 'undefined')
      return
    for (const track of ['rise', 'fill', 'anthem'] as const) {
      if (stopped)
        return
      const studio = new OfflineAudioContext(light
        ? 1
        : 2, Math.ceil(TRACK_SECONDS[track] * ctx.sampleRate), ctx.sampleRate)
      const sheet = createAnomalyScore(studio, studio.destination, light, true)
      if (track === 'rise')
        sheet.rise(0)
      else
        sheet[track]()
      tracks[track] = await studio.startRendering()
    }
  }
  if (!offline && precompute)
    prepare().catch(() => {})

  function dropBuses() {
    rising = null
    upcoming = []
    clearInterval(pump)
    pump = undefined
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
    mix(musicDb, sfxDb) {
      const t = ctx.currentTime
      music.master.gain.setTargetAtTime(MUSIC_GAIN * 10 ** (musicDb / 20), t, 0.01)
      sfx.master.gain.setTargetAtTime(SFX_GAIN * 10 ** (sfxDb / 20), t, 0.01)
    },
    duck(seconds) {
      const t = ctx.currentTime
      ducker.gain.cancelScheduledValues(t)
      ducker.gain.setTargetAtTime(DUCKED, t, 0.04)
      ducker.gain.setTargetAtTime(1, t + seconds, 0.15)
    },
    cut() {
      if (stopped)
        return
      dropBuses()
      ducker.gain.cancelScheduledValues(ctx.currentTime)
      ducker.gain.setTargetAtTime(1, ctx.currentTime, 0.02)
      for (const out of [music, sfx]) {
        out.bus = ctx.createGain()
        out.bus.connect(out.master)
      }
    },
    music(bars, level, firstChord = 0, fromBeat = 0) {
      schedule(Array.from({ length: bars }, (_, i) => [
        fromBeat * BEAT + i * BAR,
        at => bar(at, firstChord + i, level),
      ]))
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
    anthem() {
      playTrack('anthem')
    },
    fill() {
      playTrack('fill')
    },
    rise(fromBeat) {
      playTrack('rise', fromBeat)
    },
    fall() {
      if (rising) {
        rising.gain.setTargetAtTime(0, ctx.currentTime, 0.12)
        rising = null
      }
      else {
        upcoming = []
      }
    },
    chant(midi, seconds, vol = 0.07, vowel = 'oh', at = 0) {
      crowdOn(sfx, at, midi, seconds, vol, vowel)
    },
    clap(vol = 0.25, at = 0) {
      clapOn(sfx, at, vol)
    },
    radio(seconds, vol = 0.1) {
      const t = ctx.currentTime
      const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate)
      const data = buffer.getChannelData(0)
      // Souffle continu, crépitements et trous de réception.
      let level = 1
      for (let i = 0; i < data.length; i++) {
        if (i % 2400 === 0) {
          level = Math.random() < 0.16
            ? 0.15
            : 0.6 + Math.random() * 0.6
        }
        data[i] = (Math.random() * 2 - 1) * level + (Math.random() < 0.0006
          ? 2
          : 0)
      }
      const source = ctx.createBufferSource()
      source.buffer = buffer
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 1.4
      filter.frequency.setValueAtTime(700, t)
      for (let s = 0.4; s < seconds; s += 0.4)
        filter.frequency.linearRampToValueAtTime(900 + Math.random() * 1900, t + s)
      const gain = ctx.createGain()
      gain.gain.value = vol
      source.connect(filter)
      filter.connect(gain)
      gain.connect(sfx.bus)
      play(source, t, [gain])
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
        master.disconnect()
      }, fadeSeconds * 1000)
    },
  }
}
