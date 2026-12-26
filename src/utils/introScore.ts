import type { AnomalyScore } from '~/utils/anomalyScore'

/**
 * Musique de la cinématique d'ouverture, synthétisée avec les instruments de
 * `anomalyScore`. Des morceaux différents qui se suivent (boîte à musique,
 * ritournelles, punk à toute allure, fanfare) : rien n'y tourne en boucle.
 * Les heures sont en secondes, depuis le début de chaque acte.
 */

/** Durée d'un temps du morceau rapide (168 à la minute). */
export const FAST_BEAT = 60 / 168

/** Boîte à musique mielleuse, en do majeur. */
export function playFairytale(score: AnomalyScore) {
  const notes = [
    72,
    76,
    79,
    84,
    83,
    79,
    77,
    81,
    84,
    89,
    88,
    84,
    86,
    83,
    79,
    91,
  ]
  notes.forEach((midi, i) => {
    score.tone(midi, 0.5, {
      type: 'triangle',
      vol: 0.11,
      attack: 0.005,
      wet: 0.8,
    }, i * 0.3)
    score.tone(midi + 12, 0.25, { type: 'sine', vol: 0.04, wet: 0.9 }, i * 0.3 + 0.02)
  })
  for (const [at, chord] of [
    [
      0,
      [48, 55, 64],
    ],
    [
      1.8,
      [53, 57, 65],
    ],
    [
      3.6,
      [55, 59, 67],
    ],
  ] as const) {
    for (const midi of chord) {
      score.tone(midi, 2, {
        type: 'triangle',
        vol: 0.05,
        attack: 0.5,
        wet: 0.7,
      }, at)
    }
  }
}

/**
 * Une ritournelle par bestiole, toujours mignonne… sauf la dernière note, un
 * peu fausse.
 */
export function playPortrait(score: AnomalyScore, index: number) {
  const up = [0, 2, 5, 7][index % 4]
  const notes = [72, 76, 79, 84].map(midi => midi + up)
  notes.forEach((midi, i) => {
    score.tone(midi, 0.4, {
      type: 'triangle',
      vol: 0.11,
      attack: 0.005,
      wet: 0.8,
    }, i * 0.18)
  })
  score.tone(82 + up, 0.7, {
    type: 'triangle',
    vol: 0.1,
    to: 80.5 + up,
    wet: 0.8,
  }, 0.9)
  for (const midi of [48, 55, 64]) {
    score.tone(midi + up, 2, {
      type: 'triangle',
      vol: 0.05,
      attack: 0.3,
      wet: 0.7,
    })
  }
}

/** Batterie, basse et riff : `beats` temps qui montent d'un cran toutes les quatre. */
export function playStampede(score: AnomalyScore, beats: number) {
  const roots = [40, 43, 45, 47, 48, 50]
  const riffs = [
    [0, 0, 12, 0, 10, 0, 7, 3],
    [0, 12, 0, 15, 0, 17, 15, 12],
  ]
  for (let beat = 0; beat < beats; beat++) {
    const at = beat * FAST_BEAT
    const root = roots[Math.floor(beat / 4) % roots.length]
    score.kick(0.7, at)
    score.snare(0.3, at + FAST_BEAT / 2)
    for (const half of [0, 1]) {
      const t = at + half * FAST_BEAT / 2
      score.tone(root, 0.15, {
        type: 'square',
        vol: 0.11,
        cutoff: 500,
        wet: 0,
      }, t)
      const step = riffs[Math.floor(beat / 8) % riffs.length][(beat * 2 + half) % 8]
      score.tone(root + 24 + step, 0.14, { vol: 0.07, cutoff: 2800, wet: 0.2 }, t)
    }
  }
}

/** Le calme avant : un bourdon qui monte et des coups de plus en plus serrés. */
export function playSuspense(score: AnomalyScore, seconds: number) {
  score.tone(36, seconds, {
    vol: 0.1,
    attack: seconds * 0.7,
    to: 60,
    cutoff: 1200,
    wet: 0.4,
  })
  let at = 0
  let gap = 0.6
  while (at < seconds - 0.1) {
    score.kick(0.5, at)
    score.kick(0.3, at + 0.14)
    at += gap
    gap = Math.max(0.26, gap * 0.82)
  }
}

/** Le titre tombe : accord plein, puis trois notes de victoire. */
export function playTitle(score: AnomalyScore) {
  score.boom()
  score.kick(1)
  score.snare(0.5)
  for (const midi of [38, 50, 62, 66, 69])
    score.tone(midi, 2.6, { vol: 0.06, cutoff: 3200, wet: 0.7 })
  const lead = [
    [0.45, 74, 0.2],
    [0.68, 78, 0.2],
    [0.91, 81, 0.2],
    [1.14, 86, 1.6],
  ] as const
  for (const [at, midi, seconds] of lead) {
    score.tone(midi, seconds, {
      vol: 0.09,
      cutoff: 3800,
      wet: 0.5,
      detune: -6,
    }, at)
    score.tone(midi - 12, seconds, {
      vol: 0.07,
      cutoff: 2000,
      wet: 0.5,
      detune: 7,
    }, at)
    score.kick(0.5, at)
  }
  score.chant(62, 0.5, 0.14, 'hey', 1.14)
  score.clap(0.3, 1.14)
}
