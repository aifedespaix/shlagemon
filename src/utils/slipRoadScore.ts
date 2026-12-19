/**
 * Musique de Slip Road, entièrement synthétisée (aucun fichier), qui doit faire
 * culpabiliser sans jamais le dire : un bourdonnement grave dont deux notes
 * battent entre elles, et une berceuse de boîte à musique désaccordée qui
 * ralentit et descend à chaque boucle. Pendant la confirmation un battement de
 * cœur suit la pression du doigt ; à la fermeture de la caisse il s'arrête net.
 */

export type SlipScoreMode = 'browse' | 'confirm' | 'exchange' | 'after'

export interface SlipScore {
  /** Change d'ambiance. */
  mode: (m: SlipScoreMode) => void
  /** Cadence du battement de cœur, en battements par minute (mode confirmation). */
  pulse: (bpm: number) => void
  /** Coup de barreau métallique. */
  clang: () => void
  /** Le cœur s'arrête net. */
  flatline: () => void
  /** Une seule cloche, trop longue. */
  lastBell: () => void
  /** Bruit qui monte (utilisation d'un objet piégé). */
  riser: (seconds: number) => void
  /** Coup sourd. */
  thump: (power?: number) => void
  stop: (fadeSeconds?: number) => void
}

/** Degrés de la berceuse, en demi-tons au-dessus de la tonique. */
export const LULLABY = [
  0,
  3,
  7,
  3,
  5,
  3,
  2,
  0,
  -2,
  0,
  3,
  2,
  0,
  -2,
  -5,
  -2,
] as const

/** Hauteur d'une note de la berceuse à la boucle `loop` : elle descend de 3 % à chaque tour. */
export function lullabyFrequency(root: number, degree: number, loop: number): number {
  return root * 0.97 ** loop * 2 ** (degree / 12)
}

/** Écart entre deux notes à la boucle `loop` : elle ralentit de 9 % à chaque tour (plafonné à 7 tours). */
export function lullabyGap(base: number, loop: number): number {
  return base * (1 + Math.min(loop, 7) * 0.09)
}

export function createSlipScore(ctx: AudioContext, destination: AudioNode, volume: () => number): SlipScore {
  const master = ctx.createGain()
  master.gain.value = 0.0001
  master.connect(destination)
  master.gain.setTargetAtTime(Math.max(0.0001, volume()), ctx.currentTime, 0.8)

  let current: SlipScoreMode | null = null
  let loop = 0
  let lullTimer: ReturnType<typeof setTimeout> | undefined
  let heart: ReturnType<typeof setInterval> | undefined
  let heartBpm = 60
  let stopped = false
  let drones: { gain: GainNode, oscs: OscillatorNode[] }[] = []

  function bell(freq: number, when: number, vol = 0.1, dur = 1.8) {
    for (const [i, mult] of [1, 2.76, 5.4].entries()) {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.type = 'sine'
      o.frequency.value = freq * mult
      g.gain.setValueAtTime(0, when)
      g.gain.linearRampToValueAtTime(vol / (i * 1.8 + 1), when + 0.01)
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur / (i + 1))
      o.connect(g)
      g.connect(master)
      o.start(when)
      o.stop(when + dur + 0.1)
    }
  }

  function thump(vol = 0.5, freq = 48) {
    const t = ctx.currentTime
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(freq * 1.8, t)
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.12)
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35)
    o.connect(g)
    g.connect(master)
    o.start(t)
    o.stop(t + 0.4)
  }

  function drone(freq: number, detune: number) {
    const g = ctx.createGain()
    g.gain.value = 0
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 260
    const o1 = ctx.createOscillator()
    const o2 = ctx.createOscillator()
    o1.type = 'sawtooth'
    o2.type = 'sawtooth'
    o1.frequency.value = freq
    o2.frequency.value = freq * detune
    o1.connect(lp)
    o2.connect(lp)
    lp.connect(g)
    g.connect(master)
    const lfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()
    lfo.frequency.value = 0.07
    lfoGain.gain.value = 90
    lfo.connect(lfoGain)
    lfoGain.connect(lp.frequency)
    o1.start()
    o2.start()
    lfo.start()
    g.gain.setTargetAtTime(0.11, ctx.currentTime, 1.5)
    drones.push({
      gain: g,
      oscs: [o1, o2, lfo],
    })
  }

  function clearScene() {
    if (lullTimer)
      clearTimeout(lullTimer)
    lullTimer = undefined
    if (heart)
      clearInterval(heart)
    heart = undefined
    for (const d of drones) {
      d.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.4)
      for (const o of d.oscs)
        o.stop(ctx.currentTime + 2)
    }
    drones = []
  }

  function lullaby() {
    if (stopped || !current)
      return
    const root = current === 'exchange'
      ? 196
      : 220
    const gap = lullabyGap(current === 'browse'
      ? 0.9
      : 1.05, loop)
    const density = current === 'after'
      ? 0.55
      : 1
    const start = ctx.currentTime + 0.05
    LULLABY.forEach((degree, i) => {
      if (Math.random() > density)
        return
      const wobble = 1 + (Math.random() - 0.5) * 0.012 * (1 + loop * 0.4)
      bell(lullabyFrequency(root, degree, loop) * wobble, start + i * gap, 0.1, 2)
    })
    loop = Math.min(loop + 1, 7)
    lullTimer = setTimeout(lullaby, gap * LULLABY.length * 1000 + 1800)
  }

  function startHeart() {
    if (heart)
      clearInterval(heart)
    heart = setInterval(() => {
      thump(0.55, 50)
      setTimeout(thump, 230, 0.38, 44)
    }, 60_000 / heartBpm)
  }

  return {
    mode(m) {
      if (current === m || stopped)
        return
      clearScene()
      current = m
      loop = 0
      drone(m === 'exchange'
        ? 41.2
        : 55, 1.0595)
      if (m !== 'confirm') {
        drone(m === 'after'
          ? 27.5
          : 82.4, 1.06)
      }
      lullaby()
      if (m === 'confirm') {
        heartBpm = 60
        startHeart()
      }
    },
    pulse(bpm) {
      if (current !== 'confirm' || Math.abs(bpm - heartBpm) < 4)
        return
      heartBpm = bpm
      startHeart()
    },
    clang() {
      const t = ctx.currentTime
      for (const [i, f] of [310, 497, 833, 1210].entries()) {
        const o = ctx.createOscillator()
        const g = ctx.createGain()
        const bp = ctx.createBiquadFilter()
        o.type = 'square'
        o.frequency.value = f * (1 + Math.random() * 0.01)
        bp.type = 'bandpass'
        bp.frequency.value = f
        bp.Q.value = 9
        g.gain.setValueAtTime(0.16 / (i + 1), t)
        g.gain.exponentialRampToValueAtTime(0.0005, t + 0.9)
        o.connect(bp)
        bp.connect(g)
        g.connect(master)
        o.start(t)
        o.stop(t + 1)
      }
      thump(0.6, 60)
    },
    flatline() {
      if (heart)
        clearInterval(heart)
      heart = undefined
    },
    lastBell() {
      bell(174.6, ctx.currentTime + 0.1, 0.16, 4)
    },
    riser(seconds) {
      const t = ctx.currentTime
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < d.length; i++)
        d[i] = Math.random() * 2 - 1
      const src = ctx.createBufferSource()
      src.buffer = buf
      const f = ctx.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.setValueAtTime(200, t)
      f.frequency.exponentialRampToValueAtTime(2400, t + seconds)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.001, t)
      g.gain.linearRampToValueAtTime(0.12, t + seconds * 0.95)
      g.gain.linearRampToValueAtTime(0, t + seconds)
      src.connect(f)
      f.connect(g)
      g.connect(master)
      src.start()
    },
    thump,
    stop(fade = 1.5) {
      stopped = true
      clearScene()
      master.gain.setTargetAtTime(0.0001, ctx.currentTime, fade / 3)
    },
  }
}
