/**
 * Procedural combat sounds, synthesised with the Web Audio API: no file to
 * download, and every hit sounds slightly different (random pitch).
 *
 * - `click`: dry, high "tock" for the player's manual hits.
 * - `playerAttack`: punchy "thwack" when the player's Shlagémon attacks.
 * - `enemyAttack`: heavier, lower thud when the enemy attacks.
 * - `loot*`: rising chimes played when a loot box gift of that rarity appears.
 */
export type SynthSfxKind = 'click' | 'playerAttack' | 'enemyAttack' | 'lootNormal' | 'lootRare' | 'lootEpic' | 'lootLegendary'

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

const RECIPES: Record<SynthSfxKind, SynthRecipe> = {
  click: {
    freq: [900, 260],
    wave: 'triangle',
    noiseFreq: 3200,
    duration: 0.07,
    noiseGain: 0.5,
    bodyGain: 0.45,
  },
  playerAttack: {
    freq: [320, 90],
    wave: 'square',
    noiseFreq: 1800,
    duration: 0.12,
    noiseGain: 0.6,
    bodyGain: 0.25,
  },
  enemyAttack: {
    freq: [180, 55],
    wave: 'sawtooth',
    noiseFreq: 900,
    duration: 0.16,
    noiseGain: 0.55,
    bodyGain: 0.3,
  },
  lootNormal: {
    freq: [520, 420],
    wave: 'triangle',
    noiseFreq: 4000,
    duration: 0.12,
    noiseGain: 0.15,
    bodyGain: 0.35,
  },
  lootRare: {
    freq: [700, 560],
    wave: 'triangle',
    noiseFreq: 4500,
    duration: 0.18,
    noiseGain: 0.15,
    bodyGain: 0.4,
  },
  lootEpic: {
    freq: [900, 720],
    wave: 'square',
    noiseFreq: 5000,
    duration: 0.26,
    noiseGain: 0.2,
    bodyGain: 0.3,
  },
  lootLegendary: {
    freq: [1200, 900],
    wave: 'square',
    noiseFreq: 6000,
    duration: 0.4,
    noiseGain: 0.25,
    bodyGain: 0.35,
  },
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>()

/** Short white-noise buffer, created once per audio context. */
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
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

/**
 * Plays one synthesised combat sound.
 *
 * @param ctx - Audio context to play in.
 * @param destination - Node to connect to (usually the master gain).
 * @param kind - Which sound to play.
 * @param volume - Volume between 0 and 1.
 */
export function playSynthSfx(
  ctx: BaseAudioContext,
  destination: AudioNode,
  kind: SynthSfxKind,
  volume: number,
): void {
  if (volume <= 0)
    return
  const recipe = RECIPES[kind]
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
