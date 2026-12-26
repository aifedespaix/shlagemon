import type { AnomalyScore } from '~/utils/anomalyScore'

/**
 * Les airs propres à la cinématique finale, pour que chaque scène ait le sien.
 * Ils sont posés mesure par mesure avec `every` de la scène : ils se figent avec
 * la pause et s'arrêtent avec la scène.
 */
export function useFinaleMusic(score: AnomalyScore, every: (ms: number, fn: () => boolean | void) => void) {
  let tune = 0

  /** Joue `bar` tout de suite puis à chaque mesure ; un nouvel air remplace l'ancien. */
  function loop(bpm: number, bar: (beat: number, index: number) => void) {
    const mine = ++tune
    const beat = 60 / bpm
    let index = 0
    bar(beat, index)
    every(beat * 4000, () => {
      if (mine !== tune)
        return false
      bar(beat, ++index)
    })
  }

  /** Les enregistrements : une boîte à musique lente et fêlée. */
  function musicBox() {
    const notes = [
      [81, 84, 88, 84],
      [80, 84, 87, 84],
      [77, 81, 84, 81],
      [76, 80, 83, 80],
    ]
    loop(72, (beat, index) => notes[index % 4].forEach((midi, i) =>
      score.tone(midi, beat * 0.9, { type: 'sine', vol: 0.045, wet: 0.8 }, i * beat)))
  }

  /** La spore rôde : basse qui marche sur la pointe des pieds et balais. */
  function sneak() {
    const walk = [
      [40, 43, 45, 46],
      [47, 46, 45, 43],
    ]
    loop(128, (beat, index) => {
      walk[index % 2].forEach((midi, i) => {
        score.tone(midi, 0.16, {
          type: 'triangle',
          vol: 0.2,
          cutoff: 700,
          wet: 0.1,
        }, i * beat)
        score.snare(0.03, (i + 0.66) * beat)
      })
      if (index % 2)
        [76, 75].forEach((midi, i) => score.tone(midi, 0.12, { type: 'square', vol: 0.035, wet: 0.5 }, (2 + i * 0.66) * beat))
    })
  }

  /** Plus de public : fanfare de cirque en poum-tchak, qui descend d'un ton en route. */
  function circus() {
    loop(150, (beat, index) => {
      const root = 48 - (index % 4 > 1
        ? 2
        : 0)
      for (let i = 0; i < 4; i++) {
        if (i % 2 === 0) {
          score.tone(root - (i ? 5 : 0), beat * 0.6, {
            type: 'square',
            vol: 0.11,
            cutoff: 420,
            wet: 0,
          }, i * beat)
          score.kick(0.3, i * beat)
          continue
        }
        for (const midi of [root + 16, root + 19])
          score.tone(midi, 0.09, { type: 'square', vol: 0.035, cutoff: 2400 }, i * beat)
        score.snare(0.1, i * beat)
      }
    })
  }

  /** Après la fanfare : la piste de danse, basse en octaves et mains qui claquent. */
  function disco() {
    const roots = [38, 38, 43, 45]
    loop(124, (beat, index) => {
      const root = roots[index % 4]
      for (let i = 0; i < 4; i++) {
        score.kick(0.7, i * beat)
        score.tone(root, beat * 0.4, {
          type: 'sawtooth',
          vol: 0.13,
          cutoff: 700,
          wet: 0,
        }, i * beat)
        score.tone(root + 12, beat * 0.4, {
          type: 'sawtooth',
          vol: 0.11,
          cutoff: 900,
          wet: 0,
        }, (i + 0.5) * beat)
        if (i % 2)
          score.clap(0.2, i * beat)
      }
      for (const at of [0.5, 2.5])
        [root + 24, root + 28, root + 31].forEach(midi => score.tone(midi, 0.18, { vol: 0.04, cutoff: 3200, wet: 0.4 }, at * beat))
    })
  }

  function stop() {
    tune++
  }

  return { musicBox, sneak, circus, disco, stop }
}
