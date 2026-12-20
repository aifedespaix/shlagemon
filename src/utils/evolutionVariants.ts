/**
 * Variantes de l'animation d'évolution : chaque type a sa gamme, son timbre, son
 * tempo, son nombre de pulsations et la forme/couleur des éclats. L'espèce
 * d'arrivée choisit la variante (types connus d'abord, sinon un hash de son
 * identifiant), puis la mélodie varie un peu à chaque lecture.
 */
export type EvolutionVariantId = 'feu' | 'eau' | 'plante' | 'psy' | 'tenebres' | 'electrik'

export interface EvolutionVariant {
  readonly id: EvolutionVariantId
  /** Note MIDI de départ. */
  readonly root: number
  /** Degrés (demi-tons) de la gamme, 5 notes. */
  readonly scale: readonly number[]
  readonly wave: OscillatorType
  readonly gain: number
  /** Facteur appliqué à l'intervalle entre deux pulsations (plus petit = plus rapide). */
  readonly tempo: number
  readonly pulses: number
  readonly colors: readonly [string, string, string]
  /** border-radius CSS des éclats. */
  readonly shape: string
  /** Sens du tourbillon. */
  readonly spin: 1 | -1
  /** Accord final, en demi-tons depuis la tonique. */
  readonly chord: readonly number[]
  /** Les notes glissent vers la suivante. */
  readonly glide: boolean
}

export const evolutionVariants: Record<EvolutionVariantId, EvolutionVariant> = {
  feu: {
    id: 'feu',
    root: 57,
    scale: [0, 3, 5, 7, 10],
    wave: 'sawtooth',
    gain: 0.045,
    tempo: 0.74,
    pulses: 5,
    colors: ['#ff7a1a', '#ffb000', '#ff3d2e'],
    shape: '0',
    spin: 1,
    chord: [0, 4, 7],
    glide: false,
  },
  eau: {
    id: 'eau',
    root: 60,
    scale: [0, 2, 4, 7, 9],
    wave: 'sine',
    gain: 0.09,
    tempo: 0.84,
    pulses: 4,
    colors: ['#38bdf8', '#7dd3fc', '#0ea5e9'],
    shape: '50%',
    spin: -1,
    chord: [0, 4, 7, 11],
    glide: false,
  },
  plante: {
    id: 'plante',
    root: 62,
    scale: [0, 2, 4, 7, 9],
    wave: 'triangle',
    gain: 0.08,
    tempo: 0.8,
    pulses: 4,
    colors: ['#4ade80', '#16a34a', '#a3e635'],
    shape: '50% 0 50% 0',
    spin: 1,
    chord: [0, 4, 7, 9],
    glide: false,
  },
  psy: {
    id: 'psy',
    root: 64,
    scale: [0, 2, 3, 6, 7],
    wave: 'sine',
    gain: 0.07,
    tempo: 0.9,
    pulses: 6,
    colors: ['#c084fc', '#e879f9', '#818cf8'],
    shape: '50%',
    spin: -1,
    chord: [0, 3, 7, 10],
    glide: true,
  },
  tenebres: {
    id: 'tenebres',
    root: 52,
    scale: [0, 1, 4, 6, 7],
    wave: 'square',
    gain: 0.04,
    tempo: 0.95,
    pulses: 3,
    colors: ['#6b7280', '#a855f7', '#374151'],
    shape: '0',
    spin: -1,
    chord: [0, 3, 6],
    glide: false,
  },
  electrik: {
    id: 'electrik',
    root: 65,
    scale: [0, 2, 4, 7, 9],
    wave: 'square',
    gain: 0.04,
    tempo: 0.6,
    pulses: 7,
    colors: ['#facc15', '#fde047', '#ffffff'],
    shape: '0',
    spin: 1,
    chord: [0, 4, 7, 12],
    glide: false,
  },
}

const byType: Record<string, EvolutionVariantId> = {
  feu: 'feu',
  eau: 'eau',
  glace: 'eau',
  plante: 'plante',
  insecte: 'plante',
  psy: 'psy',
  fee: 'psy',
  spectre: 'tenebres',
  darksasuke: 'tenebres',
  poison: 'tenebres',
  electrique: 'electrik',
  metal: 'electrik',
}

const ids = Object.keys(evolutionVariants) as EvolutionVariantId[]

function hash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++)
    h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0
  return h
}

/** Variante de l'espèce d'arrivée (stable pour une espèce), avec une tonique légèrement décalée à chaque appel. */
export function pickEvolutionVariant(baseId: string, typeIds: readonly string[], rnd: () => number = Math.random): EvolutionVariant {
  const id = typeIds.map(t => byType[t]).find(Boolean) ?? ids[hash(baseId) % ids.length]
  const v = evolutionVariants[id]
  return {
    ...v,
    root: v.root + Math.floor(rnd() * 5) - 2,
    scale: [...v.scale].sort(() => rnd() - 0.3),
  }
}

/** Chance (en %) d'un retour ultra shiny selon la durée de la mission de progression. */
export function ultraChancePercent(durationMs: number): number {
  const min = durationMs / 60_000
  if (min >= 180)
    return 10
  if (min >= 45)
    return 3
  return 0
}
