/**
 * Procedural combat sounds, synthesised with the Web Audio API: no file to
 * download, and every hit sounds slightly different (random pitch).
 *
 * - `click`: dry, high "tock" of the interface. Combat hits live in `hitSfx`.
 * - `loot*`: loot box opening (rumble, charge, burst, glitter, jingle per rarity).
 * - `cardFlip`: a Shlagémon card turned over (rustle of cardboard, then a slap).
 * - `cap*`: capture sequence (throw, suction, shakes, result, locked click).
 */
/** L'Établi : un coup de marteau sur l'enclume, puis la cloche de fin. */
export type CraftSfxKind = 'craftHammer' | 'craftDone'

/** Après le verre : le hoquet et le rot du fêtard. */
export type DrinkSfxKind = 'drinkHiccup' | 'drinkBurp'

/** En combat : la ball, la vie qui remonte, les annonces, le cœur à bout de PV et le niveau gagné. */
export type BattleSfxKind = 'ballOpen' | 'hpRefill' | 'duelCall' | 'versus' | 'heartbeat' | 'levelUp'

export type SynthSfxKind = BattleSfxKind | DrinkSfxKind | CraftSfxKind | 'click' | 'cardFlip' | CrySfxKind | WhistleSfxKind | LootSfxKind | CaptureSfxKind

/** Les quatre cris du concours d'appeau : canard, chouette, sanglier, vache. */
export type CrySfxKind = 'cry0' | 'cry1' | 'cry2' | 'cry3'

/** Hauteur de départ et d'arrivée, timbre et durée de chaque cri. */
const CRIES: Record<CrySfxKind, { from: number, to: number, wave: OscillatorType, duration: number }> = {
  cry0: {
    from: 620,
    to: 420,
    wave: 'square',
    duration: 0.18,
  },
  cry1: {
    from: 390,
    to: 370,
    wave: 'sine',
    duration: 0.34,
  },
  cry2: {
    from: 130,
    to: 85,
    wave: 'sawtooth',
    duration: 0.26,
  },
  cry3: {
    from: 210,
    to: 165,
    wave: 'triangle',
    duration: 0.38,
  },
}

function cry(ctx: BaseAudioContext, destination: AudioNode, kind: CrySfxKind, volume: number) {
  const { from, to, wave, duration } = CRIES[kind]
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  osc.type = wave
  osc.frequency.setValueAtTime(from, now)
  osc.frequency.exponentialRampToValueAtTime(to, now + duration)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, now)
  env.gain.exponentialRampToValueAtTime(volume * 0.35, now + 0.02)
  env.gain.exponentialRampToValueAtTime(0.001, now + duration)
  osc.connect(env).connect(destination)
  osc.start(now)
  osc.stop(now + duration)
}

/** Sifflets essayés à la Palombière : un par appeau, plus le couac et le postillon. */
export type WhistleSfxKind = 'whistle0' | 'whistle1' | 'whistle2' | 'whistle3' | 'whistle4' | 'whistle5' | 'whistle6' | 'whistle7' | 'whistle8' | 'whistle9' | 'whistle10' | 'whistleShort' | 'whistleLong'

/** Du plus aigu (les morveux) au plus grave (la fin du monde) ; le dernier est celui de l'espace. */
const WHISTLE_PITCHES = [
  1568,
  1397,
  1175,
  988,
  880,
  698,
  587,
  440,
  330,
  220,
  1047,
]
const WHISTLE_WAVES: OscillatorType[] = [
  'sine',
  'sine',
  'triangle',
  'triangle',
  'triangle',
  'square',
  'square',
  'square',
  'sawtooth',
  'sawtooth',
  'sine',
]

/** Une note de sifflet, avec son trémolo de bille. */
function toot(ctx: BaseAudioContext, destination: AudioNode, at: number, duration: number, from: number, to: number, wave: OscillatorType, volume: number, warble: number) {
  const osc = ctx.createOscillator()
  osc.type = wave
  osc.frequency.setValueAtTime(from, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + duration)
  const lfo = ctx.createOscillator()
  const depth = ctx.createGain()
  lfo.frequency.value = warble
  depth.gain.value = from * 0.03
  lfo.connect(depth).connect(osc.frequency)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, at)
  env.gain.exponentialRampToValueAtTime(volume, at + 0.03)
  env.gain.exponentialRampToValueAtTime(0.001, at + duration)
  osc.connect(env).connect(destination)
  for (const node of [osc, lfo]) {
    node.start(at)
    node.stop(at + duration)
  }
}

function whistle(ctx: BaseAudioContext, destination: AudioNode, kind: WhistleSfxKind, volume: number) {
  const now = ctx.currentTime
  if (kind === 'whistleShort') {
    toot(ctx, destination, now, 0.09, 1300, 1900, 'sine', volume * 0.2, 0)
    return
  }
  if (kind === 'whistleLong') {
    toot(ctx, destination, now, 0.5, 420, 90, 'sawtooth', volume * 0.18, 31)
    return
  }
  const index = Number(kind.slice('whistle'.length))
  const pitch = WHISTLE_PITCHES[index]
  const wave = WHISTLE_WAVES[index]
  const level = volume * (wave === 'sine' || wave === 'triangle'
    ? 0.3
    : 0.12)
  // Deux coups : montant pour les sifflets pairs, descendant pour les autres.
  const second = pitch * (index % 2
    ? 0.75
    : 1.335)
  toot(ctx, destination, now, 0.2, pitch, pitch * 1.06, wave, level, 7 + index)
  toot(ctx, destination, now + 0.23, 0.42, second, second * 0.96, wave, level, 9 + index)
  // L'Appeau de l'espace répond tout seul, de très loin.
  if (index === 10)
    toot(ctx, destination, now + 0.72, 0.9, pitch * 2, pitch * 0.5, 'sine', level * 0.5, 4)
}

/**
 * Capture sounds, in the order of the sequence: `capThrow` ("fwip"), `capSuck`
 * (the mon is pulled into the ball), `capShake1/2/3` ("toc", rising pitch),
 * then one result: `capCatch` (jingle), `capDupe` (short neutral note),
 * `capShiny` (sparkling arpeggio) or `capFail` ("boing"). `capLock` is the
 * dry click of a locked capture.
 */
export type CaptureSfxKind = 'capThrow' | 'capSuck' | 'capShake1' | 'capShake2' | 'capShake3' | 'capCatch' | 'capDupe' | 'capShiny' | 'capFail' | 'capLock'

/**
 * Loot box sounds. `lootTick` (rumble), `lootCharge`/`lootChargeBig` (rising
 * sweep before the lid pops), `lootBurst` (the pop), `lootSparkle` (glitter)
 * and one jingle per rarity, richer and longer as rarity rises. Interaction
 * sounds: `lootGrab` (latch clunk when the box is opened), `lootStep0..3`
 * (the rarity ladder lighting up, one rising note per step), `lootCard` (a
 * gift landing), `lootCollect` (coins, on "Collect"), `lootAll` ("open all"
 * whoosh), `lootTally` (tiny tick for each row of the recap) and `lootBoom`
 * (deep hit under the epic/legendary climax). `odorSpray` / `odorAura` are the
 * Odor Elixir confirmation: a perfume "pshhh" then a rising shimmer.
 */
export type LootSfxKind = 'lootGrab' | 'lootStep0' | 'lootStep1' | 'lootStep2' | 'lootStep3' | 'lootCard' | 'lootCollect' | 'lootAll' | 'lootTally' | 'lootTick' | 'lootCharge' | 'lootChargeBig' | 'lootBurst' | 'lootSparkle' | 'lootNormal' | 'lootRare' | 'lootEpic' | 'lootLegendary' | 'lootBoom' | 'odorSpray' | 'odorAura'

interface SynthRecipe {
  /** Start and end frequency of the pitched body (Hz). */
  readonly freq: readonly [number, number]
  /** Oscillator waveform of the body. */
  readonly wave: OscillatorType
  /** Centre frequency of the noise "impact" band-pass filter (Hz). */
  readonly noiseFreq: number
  /** Total duration (s). */
  readonly duration: number
  /** Relative loudness of the noise and of the body. */
  readonly noiseGain: number
  readonly bodyGain: number
}

const RECIPES: Record<'click', SynthRecipe> = {
  click: {
    freq: [900, 260],
    wave: 'triangle',
    noiseFreq: 3200,
    duration: 0.07,
    noiseGain: 0.5,
    bodyGain: 0.45,
  },
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>()

/** Short white-noise buffer, created once per audio context. */
export function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseCache.get(ctx)
  if (!buffer) {
    buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.2), ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++)
      data[i] = Math.random() * 2 - 1
    noiseCache.set(ctx, buffer)
  }
  return buffer
}

interface Note {
  /** Start offset (s). */
  readonly at: number
  /** Frequency (Hz), glides to `to` when given. */
  readonly f: number
  readonly to?: number
  /** Duration (s). */
  readonly d: number
  readonly wave?: OscillatorType
  /** Relative gain, default 0.3. */
  readonly g?: number
}

/** Semitones above A4 (440 Hz). */
export const hz = (semi: number) => 440 * 2 ** (semi / 12)

export function bus(ctx: BaseAudioContext, destination: AudioNode, volume: number, ttl: number) {
  const node = ctx.createGain()
  node.gain.value = volume
  node.connect(destination)
  setTimeout(() => node.disconnect(), (ttl + 0.3) * 1000)
  return node
}

export function note(ctx: BaseAudioContext, dest: AudioNode, n: Note): void {
  const start = ctx.currentTime + n.at
  const end = start + n.d
  const osc = ctx.createOscillator()
  osc.type = n.wave ?? 'triangle'
  osc.frequency.setValueAtTime(n.f, start)
  if (n.to)
    osc.frequency.exponentialRampToValueAtTime(n.to, end)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, start)
  env.gain.exponentialRampToValueAtTime(n.g ?? 0.3, start + Math.min(0.012, n.d / 3))
  env.gain.exponentialRampToValueAtTime(0.0001, end)
  osc.connect(env).connect(dest)
  osc.start(start)
  osc.stop(end + 0.02)
}

/** Filtered noise whose centre frequency glides from `from` to `to`. */
export function sweep(ctx: BaseAudioContext, dest: AudioNode, at: number, d: number, from: number, to: number, g: number, q = 1.2): void {
  const start = ctx.currentTime + at
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer(ctx)
  src.loop = true
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = q
  band.frequency.setValueAtTime(from, start)
  band.frequency.exponentialRampToValueAtTime(to, start + d)
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, start)
  env.gain.exponentialRampToValueAtTime(g, start + d * 0.85)
  env.gain.exponentialRampToValueAtTime(0.0001, start + d)
  src.connect(band).connect(env).connect(dest)
  src.start(start)
  src.stop(start + d + 0.02)
}

/** Bright "ting"s scattered over a span, rising in pitch: glitter. */
function glitter(ctx: BaseAudioContext, dest: AudioNode, at: number, span: number, count: number, g: number): void {
  for (let i = 0; i < count; i++) {
    const semi = 24 + Math.floor(Math.random() * 14)
    note(ctx, dest, {
      at: at + (i / count) * span + Math.random() * 0.04,
      f: hz(semi),
      d: 0.12 + Math.random() * 0.1,
      g: g * (0.6 + Math.random() * 0.4),
    })
  }
}

/** Arpeggio then sustained chord, each voice slightly doubled for width. */
export function jingle(ctx: BaseAudioContext, dest: AudioNode, semis: number[], step: number, wave: OscillatorType, g: number, tail: number): void {
  semis.forEach((s, i) => {
    note(ctx, dest, {
      at: i * step,
      f: hz(s),
      d: i === semis.length - 1
        ? tail
        : step * 2.2,
      wave,
      g,
    })
    note(ctx, dest, {
      at: i * step,
      f: hz(s + 12) * 1.003,
      d: step * 1.6,
      wave: 'sine',
      g: g * 0.6,
    })
  })
}

/** Une marche de l'échelle de rareté : une note montante et un « tic ». */
function ladderStep(ctx: BaseAudioContext, dest: AudioNode, volume: number, semi: number): void {
  const o = bus(ctx, dest, volume, 0.4)
  note(ctx, o, {
    at: 0,
    f: hz(semi),
    d: 0.2,
    wave: 'triangle',
    g: 0.3,
  })
  note(ctx, o, {
    at: 0,
    f: hz(semi + 12),
    d: 0.14,
    wave: 'sine',
    g: 0.12,
  })
  sweep(ctx, o, 0, 0.05, 3000, 1500, 0.15)
}

/**
 * Gain de présence par son de loot box. Les sons sont synthétisés avec de
 * petits gains par note : mesurés hors-ligne (RMS sur la partie audible), ils
 * sortaient 3 à 4 fois sous les sons échantillonnés du jeu. Chaque facteur
 * amène le son vers la cible RMS visée (≈ 0,10-0,20) ; le limiteur de
 * `lootOutput` retient les pics.
 */
export const LOOT_GAIN: Record<LootSfxKind, number> = {
  lootGrab: 1.8,
  lootStep0: 2.4,
  lootStep1: 2.4,
  lootStep2: 2.5,
  lootStep3: 2.6,
  lootCard: 1.9,
  lootCollect: 2.4,
  lootAll: 2.2,
  lootTally: 4.5,
  lootTick: 1.8,
  lootCharge: 3.2,
  lootChargeBig: 3.4,
  lootBurst: 1.4,
  lootSparkle: 3.6,
  lootNormal: 1.7,
  lootRare: 1.9,
  lootEpic: 2.6,
  lootLegendary: 2,
  lootBoom: 1.3,
  odorSpray: 3,
  odorAura: 2.6,
}

/** Vrai pour les sons de loot box (voir `LOOT_GAIN`). */
export function isLootSfx(kind: string): kind is LootSfxKind {
  return kind in LOOT_GAIN
}

const limiterCache = new WeakMap<BaseAudioContext, DynamicsCompressorNode>()

/** Limiteur commun aux sons de loot box : retient les pics après le gain de présence. */
function lootOutput(ctx: BaseAudioContext, destination: AudioNode): AudioNode {
  let node = limiterCache.get(ctx)
  if (!node) {
    node = ctx.createDynamicsCompressor()
    node.threshold.value = -10
    node.knee.value = 6
    node.ratio.value = 10
    node.attack.value = 0.002
    node.release.value = 0.12
    node.connect(destination)
    limiterCache.set(ctx, node)
  }
  return node
}

const LOOT_PLAYERS: Record<LootSfxKind, (ctx: BaseAudioContext, dest: AudioNode, volume: number) => void> = {
  // Prise en main : un « clac » de loquet, sec, puis un souffle.
  lootGrab: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    note(ctx, o, {
      at: 0,
      f: 300,
      to: 110,
      d: 0.09,
      wave: 'square',
      g: 0.22,
    })
    note(ctx, o, {
      at: 0.06,
      f: 520,
      to: 260,
      d: 0.08,
      wave: 'triangle',
      g: 0.3,
    })
    sweep(ctx, o, 0, 0.12, 2400, 800, 0.35)
  },
  lootStep0: (ctx, dest, v) => ladderStep(ctx, dest, v, 3),
  lootStep1: (ctx, dest, v) => ladderStep(ctx, dest, v, 7),
  lootStep2: (ctx, dest, v) => ladderStep(ctx, dest, v, 10),
  lootStep3: (ctx, dest, v) => ladderStep(ctx, dest, v, 15),
  // Un cadeau se pose : « plop » arrondi et petit ting.
  lootCard: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    note(ctx, o, {
      at: 0,
      f: 380 * (0.95 + Math.random() * 0.1),
      to: 150,
      d: 0.12,
      wave: 'sine',
      g: 0.55,
    })
    note(ctx, o, {
      at: 0.03,
      f: hz(24 + Math.floor(Math.random() * 5)),
      d: 0.1,
      g: 0.1,
    })
  },
  // Récupérer : cascade de pièces.
  lootCollect: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.7)
    ;[0, 0.07, 0.14, 0.23].forEach((at, i) => {
      note(ctx, o, {
        at,
        f: hz(19 + i * 3),
        d: 0.12,
        wave: 'square',
        g: 0.1,
      })
      note(ctx, o, {
        at,
        f: hz(31 + i * 3),
        d: 0.1,
        wave: 'sine',
        g: 0.12,
      })
    })
  },
  // Tout ouvrir : souffle montant et trois notes qui s'enchaînent.
  lootAll: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.8)
    sweep(ctx, o, 0, 0.45, 400, 4000, 0.45)
    jingle(ctx, o, [-2, 3, 7], 0.07, 'triangle', 0.22, 0.3)
  },
  lootTally: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.15)
    note(ctx, o, {
      at: 0,
      f: hz(26 + Math.floor(Math.random() * 4)),
      d: 0.06,
      g: 0.12,
    })
  },
  lootTick: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.2)
    note(ctx, o, {
      at: 0,
      f: 140 * (0.9 + Math.random() * 0.2),
      to: 60,
      d: 0.1,
      wave: 'sine',
      g: 0.7,
    })
    sweep(ctx, o, 0, 0.06, 1200, 500, 0.25)
  },
  lootCharge: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.2)
    sweep(ctx, o, 0, 1.0, 300, 2800, 0.5)
    note(ctx, o, {
      at: 0,
      f: 160,
      to: 520,
      d: 1.0,
      wave: 'triangle',
      g: 0.14,
    })
  },
  lootChargeBig: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 2.2)
    sweep(ctx, o, 0, 2.0, 200, 4200, 0.6)
    note(ctx, o, {
      at: 0,
      f: 110,
      to: 880,
      d: 2.0,
      wave: 'sawtooth',
      g: 0.1,
    })
    note(ctx, o, {
      at: 0.3,
      f: 165,
      to: 1320,
      d: 1.7,
      wave: 'triangle',
      g: 0.1,
    })
  },
  lootBurst: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.8)
    note(ctx, o, {
      at: 0,
      f: 220,
      to: 45,
      d: 0.35,
      wave: 'sine',
      g: 0.9,
    })
    sweep(ctx, o, 0, 0.25, 6000, 700, 0.8, 0.7)
    glitter(ctx, o, 0.04, 0.3, 4, 0.12)
  },
  lootSparkle: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.6)
    glitter(ctx, o, 0, 0.3, 3, 0.18)
  },
  // Apothéose épique/légendaire : coup grave, onde de choc et gerbe aiguë.
  lootBoom: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.2)
    note(ctx, o, {
      at: 0,
      f: 130,
      to: 36,
      d: 0.7,
      wave: 'sine',
      g: 0.95,
    })
    note(ctx, o, {
      at: 0,
      f: 260,
      to: 70,
      d: 0.3,
      wave: 'triangle',
      g: 0.4,
    })
    sweep(ctx, o, 0, 0.5, 5000, 300, 0.7, 0.6)
    glitter(ctx, o, 0.05, 0.5, 6, 0.14)
  },
  // Élixir d'odeur, 1/2 : un flacon qu'on vaporise (souffle sifflant, deux « pschit »).
  odorSpray: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.6)
    sweep(ctx, o, 0, 0.22, 3200, 7000, 0.5, 0.9)
    sweep(ctx, o, 0.18, 0.3, 6500, 2500, 0.45, 0.9)
    note(ctx, o, {
      at: 0,
      f: hz(-9),
      to: hz(-14),
      d: 0.12,
      wave: 'sine',
      g: 0.2,
    })
  },
  // Élixir d'odeur, 2/3 : l'effet prend, arpège montant et nappe scintillante.
  odorAura: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.3)
    jingle(ctx, o, [0, 4, 7, 12], 0.09, 'triangle', 0.26, 0.6)
    note(ctx, o, {
      at: 0.05,
      f: hz(-12),
      to: hz(0),
      d: 0.7,
      wave: 'sine',
      g: 0.3,
    })
    glitter(ctx, o, 0.25, 0.7, 6, 0.14)
  },
  // Commun : deux notes sobres.
  lootNormal: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.5)
    jingle(ctx, o, [3, 7], 0.08, 'triangle', 0.3, 0.28)
  },
  // Rare : arpège de trois notes et un peu de paillettes.
  lootRare: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.9)
    jingle(ctx, o, [3, 7, 10], 0.085, 'triangle', 0.3, 0.45)
    glitter(ctx, o, 0.2, 0.3, 3, 0.1)
  },
  // Épique : arpège sur deux octaves, accord tenu, pluie de paillettes.
  lootEpic: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.5)
    jingle(ctx, o, [3, 7, 10, 15, 19], 0.08, 'square', 0.16, 0.8)
    note(ctx, o, {
      at: 0.4,
      f: hz(-9),
      d: 0.9,
      wave: 'sawtooth',
      g: 0.12,
    })
    glitter(ctx, o, 0.3, 0.7, 7, 0.14)
  },
  // Légendaire : fanfare complète, basse, accord majeur et pluie de paillettes.
  lootLegendary: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 3)
    jingle(ctx, o, [3, 7, 10, 15, 19, 22, 27], 0.09, 'square', 0.16, 1.6)
    ;[3, 7, 10, 15].forEach(s => note(ctx, o, {
      at: 0.65,
      f: hz(s - 12),
      d: 1.9,
      wave: 'sawtooth',
      g: 0.09,
    }))
    note(ctx, o, {
      at: 0,
      f: hz(-21),
      to: hz(-33),
      d: 0.6,
      wave: 'sine',
      g: 0.8,
    })
    sweep(ctx, o, 0.5, 1.4, 3000, 9000, 0.25, 2)
    glitter(ctx, o, 0.4, 1.6, 16, 0.14)
  },
}

/** Pitch of the three "toc" shakes (semitones above A4): C4, E4, G4. */
const SHAKE_SEMIS = [-9, -5, -2] as const

/** One "toc": a short pitched knock, falling a little, plus a dry tick. */
function toc(ctx: BaseAudioContext, dest: AudioNode, semi: number): void {
  const f = hz(semi)
  note(ctx, dest, {
    at: 0,
    f,
    to: f * 0.72,
    d: 0.13,
    wave: 'triangle',
    g: 0.55,
  })
  note(ctx, dest, {
    at: 0,
    f: f * 2,
    to: f * 1.4,
    d: 0.05,
    wave: 'sine',
    g: 0.18,
  })
  sweep(ctx, dest, 0, 0.035, 1800, 700, 0.22, 1.5)
}

const CAPTURE_PLAYERS: Record<CaptureSfxKind, (ctx: BaseAudioContext, dest: AudioNode, volume: number) => void> = {
  // Lancer : souffle montant et sifflement bref.
  capThrow: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    sweep(ctx, o, 0, 0.2, 500, 3600, 0.4, 1.6)
    note(ctx, o, {
      at: 0,
      f: 320,
      to: 1000,
      d: 0.16,
      wave: 'sine',
      g: 0.12,
    })
  },
  // Aspiration : souffle qui s'engouffre (aigu vers grave) et petit « clac » de fermeture.
  capSuck: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.7)
    sweep(ctx, o, 0, 0.48, 3000, 350, 0.38, 2)
    note(ctx, o, {
      at: 0,
      f: 1000,
      to: 170,
      d: 0.48,
      wave: 'triangle',
      g: 0.14,
    })
    note(ctx, o, {
      at: 0.47,
      f: 210,
      to: 100,
      d: 0.08,
      wave: 'sine',
      g: 0.5,
    })
  },
  capShake1: (ctx, dest, v) => toc(ctx, bus(ctx, dest, v, 0.3), SHAKE_SEMIS[0]),
  capShake2: (ctx, dest, v) => toc(ctx, bus(ctx, dest, v, 0.3), SHAKE_SEMIS[1]),
  capShake3: (ctx, dest, v) => toc(ctx, bus(ctx, dest, v, 0.3), SHAKE_SEMIS[2]),
  // Capture réussie : « clac » de verrouillage puis arpège do-mi-sol-do.
  capCatch: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1)
    note(ctx, o, {
      at: 0,
      f: 230,
      to: 110,
      d: 0.09,
      wave: 'sine',
      g: 0.5,
    })
    jingle(ctx, o, [3, 7, 10, 15], 0.085, 'triangle', 0.28, 0.45)
  },
  // Doublon : une seule note neutre, plus courte, sans fanfare.
  capDupe: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.4)
    note(ctx, o, {
      at: 0,
      f: 230,
      to: 110,
      d: 0.09,
      wave: 'sine',
      g: 0.5,
    })
    note(ctx, o, {
      at: 0.02,
      f: hz(3),
      d: 0.2,
      wave: 'triangle',
      g: 0.28,
    })
  },
  // Shiny : arpège ascendant sur deux octaves, chaleureux, nappe de paillettes aiguës.
  capShiny: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.8)
    jingle(ctx, o, [3, 7, 10, 15, 19, 22], 0.075, 'triangle', 0.24, 0.8)
    sweep(ctx, o, 0.1, 0.9, 4000, 9500, 0.14, 2.5)
    glitter(ctx, o, 0.2, 0.9, 10, 0.14)
  },
  // Raté : « boing » de ressort (hauteur qui chute avec un vibrato) et petit souffle.
  capFail: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.6)
    const start = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(520, start)
    osc.frequency.exponentialRampToValueAtTime(170, start + 0.38)
    const lfo = ctx.createOscillator()
    lfo.frequency.value = 26
    const depth = ctx.createGain()
    depth.gain.setValueAtTime(110, start)
    depth.gain.exponentialRampToValueAtTime(8, start + 0.38)
    lfo.connect(depth).connect(osc.frequency)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, start)
    env.gain.exponentialRampToValueAtTime(0.5, start + 0.012)
    env.gain.exponentialRampToValueAtTime(0.0001, start + 0.4)
    osc.connect(env).connect(o)
    osc.start(start)
    lfo.start(start)
    osc.stop(start + 0.42)
    lfo.stop(start + 0.42)
    sweep(ctx, o, 0, 0.1, 2400, 600, 0.2)
  },
  // Verrouillé : « clic » sec, deux micro-impacts rapprochés.
  capLock: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.15)
    sweep(ctx, o, 0, 0.025, 2600, 1600, 0.45, 3)
    note(ctx, o, {
      at: 0,
      f: 190,
      to: 120,
      d: 0.04,
      wave: 'square',
      g: 0.2,
    })
    sweep(ctx, o, 0.05, 0.02, 1500, 900, 0.25, 3)
  },
}

/**
 * Carte retournée : un froissement qui monte pendant le pivot, puis le « clac »
 * du carton qui se pose (calé sur la fin de l'animation).
 */
function cardFlip(ctx: BaseAudioContext, dest: AudioNode, volume: number): void {
  const out = bus(ctx, dest, volume, 0.8)
  const tune = 0.92 + Math.random() * 0.16
  sweep(ctx, out, 0, 0.34, 900 * tune, 3600 * tune, 0.34, 0.9)
  sweep(ctx, out, 0.56, 0.07, 2600 * tune, 700 * tune, 0.55, 0.8)
  note(ctx, out, {
    at: 0.6,
    f: 190 * tune,
    to: 80,
    d: 0.09,
    g: 0.28,
  })
}

const DRINK_PLAYERS: Record<DrinkSfxKind, (ctx: BaseAudioContext, dest: AudioNode, volume: number) => void> = {
  // « Hic ! » : la glotte claque et la voix saute vers l'aigu.
  drinkHiccup: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.3)
    const tune = 0.85 + Math.random() * 0.3
    sweep(ctx, o, 0, 0.03, 1800, 900, 0.35, 1.2)
    note(ctx, o, {
      at: 0.01,
      f: 240 * tune,
      to: 720 * tune,
      d: 0.11,
      wave: 'triangle',
      g: 0.8,
    })
  },
  // Rot : une voix grave qui descend, hachée par petits paquets.
  drinkBurp: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.6)
    const tune = 0.85 + Math.random() * 0.3
    for (let i = 0; i < 9; i++) {
      const f = (135 - i * 7 + Math.random() * 18) * tune
      note(ctx, o, {
        at: i * 0.042,
        f,
        to: f * 0.8,
        d: 0.06,
        wave: 'sawtooth',
        g: 0.95 - i * 0.05,
      })
    }
    sweep(ctx, o, 0, 0.38, 520 * tune, 260 * tune, 0.6, 3)
  },
}

const CRAFT_PLAYERS: Record<CraftSfxKind, (ctx: BaseAudioContext, dest: AudioNode, volume: number) => void> = {
  // Coup de marteau : choc sourd, puis l'enclume qui tinte sur deux partiels faux.
  craftHammer: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.4)
    const tune = 0.94 + Math.random() * 0.12
    sweep(ctx, o, 0, 0.04, 2600 * tune, 900 * tune, 0.6, 0.8)
    note(ctx, o, {
      at: 0,
      f: 150 * tune,
      to: 70,
      d: 0.09,
      wave: 'sine',
      g: 0.7,
    })
    note(ctx, o, {
      at: 0.005,
      f: 1180 * tune,
      d: 0.22,
      wave: 'triangle',
      g: 0.22,
    })
    note(ctx, o, {
      at: 0.005,
      f: 2930 * tune,
      d: 0.14,
      wave: 'sine',
      g: 0.12,
    })
  },
  // C'est prêt : la cloche du micro-ondes.
  craftDone: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.8)
    note(ctx, o, {
      at: 0,
      f: hz(19),
      d: 0.6,
      wave: 'sine',
      g: 0.35,
    })
    note(ctx, o, {
      at: 0,
      f: hz(31) * 1.004,
      d: 0.3,
      wave: 'sine',
      g: 0.12,
    })
  },
}

/**
 * Plays one synthesised sound.
 *
 * @param ctx - Audio context to play in.
 * @param destination - Node to connect to (usually the master gain).
 * @param kind - Which sound to play.
 * @param volume - Volume between 0 and 1.
 */
/** Deux niveaux plus rapprochés que ça (s) ne font qu'un son. */
const LEVEL_GAP = 0.11
/** Sans nouveau niveau pendant ce temps (s), la fanfare entière revient. */
const LEVEL_BURST = 1.2
/** Gamme pentatonique (demi-tons depuis le la) : n'importe quelle suite sonne juste. */
const LEVEL_SCALE = [15, 17, 19, 22, 24, 27, 29, 31]
let levelHeardAt = Number.NEGATIVE_INFINITY
let levelRank = 0

/**
 * Rang du niveau dans la rafale en cours : 0 pour la fanfare, 1, 2… pour les
 * notes qui la suivent, `null` quand le précédent sonne encore de trop près.
 *
 * @param now - Horloge audio, en secondes.
 */
export function levelUpRank(now: number): number | null {
  const since = now - levelHeardAt
  if (since >= 0 && since < LEVEL_GAP)
    return null
  levelRank = since >= 0 && since < LEVEL_BURST
    ? levelRank + 1
    : 0
  levelHeardAt = now
  return levelRank
}

/** Demi-ton de la note de rafale : elle monte, puis tourne sur le haut de la gamme. */
export function levelUpPitch(rank: number): number {
  const i = rank - 1
  return i < LEVEL_SCALE.length
    ? LEVEL_SCALE[i]
    : LEVEL_SCALE[LEVEL_SCALE.length - 4 + i % 4]
}

const BATTLE_PLAYERS: Record<BattleSfxKind, (ctx: BaseAudioContext, dest: AudioNode, volume: number) => void> = {
  // Ouverture : « clac » du couvercle, souffle qui s'élargit et deux notes claires.
  ballOpen: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.6)
    note(ctx, o, {
      at: 0,
      f: 260,
      to: 120,
      d: 0.07,
      wave: 'square',
      g: 0.25,
    })
    sweep(ctx, o, 0.02, 0.32, 600, 4200, 0.35, 1.2)
    note(ctx, o, {
      at: 0.06,
      f: hz(3),
      d: 0.16,
      wave: 'triangle',
      g: 0.26,
    })
    note(ctx, o, {
      at: 0.13,
      f: hz(10),
      d: 0.28,
      wave: 'triangle',
      g: 0.26,
    })
  },
  // Soin : six petites notes qui grimpent, comme une jauge qui se remplit.
  hpRefill: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.7)
    ;[-9, -5, -2, 3, 7, 10].forEach((semi, i) => note(ctx, o, {
      at: i * 0.075,
      f: hz(semi),
      d: 0.11,
      wave: 'sine',
      g: 0.28,
    }))
    note(ctx, o, {
      at: 0.45,
      f: hz(15),
      d: 0.3,
      wave: 'triangle',
      g: 0.2,
    })
  },
  // Annonce d'un duel : un coup de gong et deux notes qui lancent le combat.
  duelCall: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.6)
    note(ctx, o, {
      at: 0,
      f: 130,
      to: 104,
      d: 0.7,
      wave: 'triangle',
      g: 0.5,
    })
    sweep(ctx, o, 0, 0.25, 2400, 700, 0.25, 1)
    note(ctx, o, {
      at: 0.18,
      f: hz(-2),
      d: 0.12,
      wave: 'square',
      g: 0.14,
    })
    note(ctx, o, {
      at: 0.32,
      f: hz(5),
      d: 0.3,
      wave: 'square',
      g: 0.14,
    })
  },
  // Entrée « VS » : deux coups de cuivres, l'impact, puis l'accord qui tient.
  versus: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 1.5)
    ;[0, 0.16].forEach(at => [-14, -7].forEach(semi => note(ctx, o, {
      at,
      f: hz(semi),
      d: 0.12,
      wave: 'sawtooth',
      g: 0.12,
    })))
    note(ctx, o, {
      at: 0.38,
      f: 150,
      to: 55,
      d: 0.35,
      wave: 'sine',
      g: 0.6,
    })
    sweep(ctx, o, 0.38, 0.3, 3000, 500, 0.3, 0.9)
    ;[-12, -5, 0, 4].forEach(semi => note(ctx, o, {
      at: 0.38,
      f: hz(semi),
      d: 0.8,
      wave: 'sawtooth',
      g: 0.08,
    }))
  },
  // Battement de cœur : « boum-boum » sourd, avec assez d'aigu pour un téléphone.
  heartbeat: (ctx, dest, v) => {
    const o = bus(ctx, dest, v, 0.5)
    ;[0, 0.2].forEach((at, i) => {
      note(ctx, o, {
        at,
        f: 130,
        to: 55,
        d: 0.14,
        wave: 'sine',
        g: i ? 0.45 : 0.6,
      })
      note(ctx, o, {
        at,
        f: 260,
        to: 110,
        d: 0.08,
        wave: 'triangle',
        g: i ? 0.12 : 0.18,
      })
    })
  },
  // Niveau gagné : montée vive do-mi-sol, accord tenu et pluie d'étincelles.
  levelUp: (ctx, dest, v) => {
    const rank = levelUpRank(ctx.currentTime)
    if (rank === null)
      return
    const o = bus(ctx, dest, v, 2.3)
    // En rafale, juste une petite note douce : la fanfare répétée fatiguerait.
    if (rank > 0) {
      note(ctx, o, {
        at: 0,
        f: hz(levelUpPitch(rank)),
        d: 0.16,
        wave: 'triangle',
        g: 0.13,
      })
      return
    }
    ;[3, 7, 10].forEach((semi, i) => note(ctx, o, {
      at: i * 0.07,
      f: hz(semi),
      d: 0.12,
      wave: 'square',
      g: 0.11,
    }))
    ;[15, 10, 7].forEach((semi, i) => note(ctx, o, {
      at: 0.21,
      f: hz(semi),
      d: 0.55,
      wave: 'triangle',
      g: i ? 0.14 : 0.3,
    }))
    ;[22, 27, 31, 34].forEach((semi, i) => note(ctx, o, {
      at: 0.3 + i * 0.06,
      f: hz(semi),
      d: 0.18,
      wave: 'sine',
      g: 0.09,
    }))
  },
}

export function playSynthSfx(
  ctx: BaseAudioContext,
  destination: AudioNode,
  kind: SynthSfxKind,
  volume: number,
): void {
  if (volume <= 0)
    return
  if (kind in LOOT_PLAYERS) {
    LOOT_PLAYERS[kind as LootSfxKind](ctx, lootOutput(ctx, destination), volume * LOOT_GAIN[kind as LootSfxKind])
    return
  }
  if (kind in DRINK_PLAYERS) {
    DRINK_PLAYERS[kind as DrinkSfxKind](ctx, destination, volume)
    return
  }
  if (kind in CRAFT_PLAYERS) {
    CRAFT_PLAYERS[kind as CraftSfxKind](ctx, destination, volume)
    return
  }
  if (kind in BATTLE_PLAYERS) {
    BATTLE_PLAYERS[kind as BattleSfxKind](ctx, destination, volume)
    return
  }
  if (kind in CAPTURE_PLAYERS) {
    CAPTURE_PLAYERS[kind as CaptureSfxKind](ctx, destination, volume)
    return
  }
  if (kind === 'cardFlip') {
    cardFlip(ctx, destination, volume)
    return
  }
  if (kind.startsWith('whistle')) {
    whistle(ctx, destination, kind as WhistleSfxKind, volume)
    return
  }
  if (kind in CRIES) {
    cry(ctx, destination, kind as CrySfxKind, volume)
    return
  }
  const recipe = RECIPES[kind as keyof typeof RECIPES]
  const now = ctx.currentTime
  const end = now + recipe.duration
  const detune = 0.85 + Math.random() * 0.3

  const out = ctx.createGain()
  out.gain.value = volume
  out.connect(destination)

  // Impact : bruit filtré très court
  const noise = ctx.createBufferSource()
  noise.buffer = noiseBuffer(ctx)
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = recipe.noiseFreq * detune
  band.Q.value = 0.8
  const noiseEnv = ctx.createGain()
  noiseEnv.gain.setValueAtTime(recipe.noiseGain, now)
  noiseEnv.gain.exponentialRampToValueAtTime(0.001, now + recipe.duration * 0.6)
  noise.connect(band).connect(noiseEnv).connect(out)

  // Corps : oscillateur dont la hauteur chute (effet « coup »)
  const osc = ctx.createOscillator()
  osc.type = recipe.wave
  osc.frequency.setValueAtTime(recipe.freq[0] * detune, now)
  osc.frequency.exponentialRampToValueAtTime(recipe.freq[1] * detune, end)
  const bodyEnv = ctx.createGain()
  bodyEnv.gain.setValueAtTime(0.0001, now)
  bodyEnv.gain.exponentialRampToValueAtTime(recipe.bodyGain, now + 0.005)
  bodyEnv.gain.exponentialRampToValueAtTime(0.001, end)
  osc.connect(bodyEnv).connect(out)

  noise.start(now)
  noise.stop(end)
  osc.start(now)
  osc.stop(end)
  osc.onended = () => out.disconnect()
}
