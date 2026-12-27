/**
 * Ce que la piste entend : le morceau du Schlagumba est analysé en direct, avant
 * le réglage de volume (la salle vit même quand la musique est au minimum).
 */

/** Ambiance entendue : la salle se calme pendant les breaks, s'énerve sur les drops. */
export type ClubMood = 'calm' | 'groove' | 'wild'

export interface ClubMeterReading {
  /** Niveaux des barres de la platine, des graves aux aigus (0 à 1). */
  bands: number[]
  /** Poids des graves : la grosse caisse (0 à 1). */
  bass: number
  /** Volume du moment rapporté au plus fort du morceau (0 à 1). */
  energy: number
  /** Instant du morceau entendu, en ms. */
  position: number
  /** Numéro de la lecture entendue : il change à chaque morceau lancé. */
  take: number
}

export const BAND_COUNT = 9
/** Volume efficace d'un passage plein : le point de départ du plus fort entendu. */
const LOUD_RMS = 0.16

/** Découpe un spectre en bandes de plus en plus larges, comme l'oreille. */
export function toBands(spectrum: Uint8Array, count = BAND_COUNT): number[] {
  const top = Math.floor(spectrum.length * 0.6)
  return Array.from({ length: count }, (_, i) => {
    const from = Math.floor(top ** (i / count))
    const to = Math.max(from + 1, Math.floor(top ** ((i + 1) / count)))
    let sum = 0
    for (let k = from; k < to; k++)
      sum += spectrum[k]
    return sum / (to - from) / 255
  })
}

/** Humeur de la salle, avec une marge pour ne pas hésiter entre deux. */
export function clubMood(energy: number, previous: ClubMood): ClubMood {
  if (energy < (previous === 'calm'
    ? 0.72
    : 0.64)) {
    return 'calm'
  }
  if (energy > (previous === 'wild'
    ? 0.82
    : 0.9)) {
    return 'wild'
  }
  return 'groove'
}

let analyser: AnalyserNode | null = null
let clock: (() => number) | null = null
let spectrum = new Uint8Array(0)
let wave = new Float32Array(0)
let peak = LOUD_RMS
let smooth = 0
let take = 0

/** Branche une source du morceau sur l'analyse, en parallèle de sa sortie. */
export function tapClubAudio(ctx: AudioContext, source: AudioNode, position: () => number): void {
  if (typeof ctx.createAnalyser !== 'function')
    return
  if (!analyser || analyser.context !== ctx) {
    analyser = ctx.createAnalyser()
    analyser.fftSize = 1024
    analyser.smoothingTimeConstant = 0.55
    // Plage plus haute que par défaut : la grosse caisse saturerait les barres.
    analyser.minDecibels = -80
    analyser.maxDecibels = -8
    spectrum = new Uint8Array(analyser.frequencyBinCount)
    wave = new Float32Array(analyser.fftSize)
  }
  source.connect(analyser)
  clock = position
  peak = LOUD_RMS
  // Un nouveau morceau part en « ça groove », pas sur le niveau du précédent.
  smooth = LOUD_RMS * 0.8
  take += 1
}

/** Plus rien ne joue. */
export function untapClubAudio(position: () => number): void {
  if (clock === position)
    clock = null
}

/** Lecture de l'instant, ou `null` si aucun morceau ne joue. */
export function readClubMeter(): ClubMeterReading | null {
  if (!analyser || !clock)
    return null
  analyser.getByteFrequencyData(spectrum)
  analyser.getFloatTimeDomainData(wave)
  let sum = 0
  for (const sample of wave)
    sum += sample * sample
  const rms = Math.sqrt(sum / wave.length)
  // Un creux d'un temps ne calme pas la salle : on lisse sur une mesure environ.
  smooth += (rms - smooth) * 0.03
  peak = Math.max(smooth, peak * 0.9995, LOUD_RMS * 0.6)
  const bands = toBands(spectrum)
  return {
    bands,
    bass: Math.min(1, Math.max(0, ((bands[0] + bands[1]) / 2 - 0.55) * 3)),
    energy: Math.min(1, smooth / peak),
    position: clock(),
    take,
  }
}
