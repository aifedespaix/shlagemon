import { describe, expect, it } from 'vitest'
import { clubTracks } from '../src/data/nightclub/tracks'
import { CLUB_LEVELS, clubTip, FULL_TIPS_PER_DAY, judge, rankOf, RhythmRun } from '../src/utils/rhythm'

describe('jeu de rythme', () => {
  it('juge selon l’écart à la note', () => {
    expect(judge(10, 'normal')).toBe('perfect')
    expect(judge(-90, 'normal')).toBe('good')
    expect(judge(150, 'normal')).toBe('ok')
    expect(judge(200, 'normal')).toBeNull()
  })

  it('frappe la note du couloir, passe celles laissées filer', () => {
    const run = new RhythmRun([
      [1000, 0],
      [2000, 1],
    ], 'normal')
    expect(run.press(1, 1000)).toBeNull()
    expect(run.press(0, 1010)?.judgement).toBe('perfect')
    expect(run.update(2500)).toBe('miss')
    const summary = run.summary()
    expect(summary.accuracy).toBe(0.5)
    expect(summary.fullCombo).toBe(false)
  })

  it('compte une tenue gardée jusqu’au bout, pas une tenue lâchée tôt', () => {
    const held = new RhythmRun([
      [1000, 2, 800],
    ], 'normal')
    held.press(2, 1000)
    held.update(1900)
    expect(held.summary()).toMatchObject({ accuracy: 1, rank: 'S', fullCombo: true })

    const dropped = new RhythmRun([
      [1000, 2, 800],
    ], 'normal')
    dropped.press(2, 1000)
    expect(dropped.release(2, 1200)).toBe('miss')
    expect(dropped.summary().accuracy).toBe(0.5)
  })

  it('réduit le pourboire après les premières danses du jour', () => {
    expect(clubTip(100, 'A', 'normal', 0, 0)).toBe(600)
    expect(clubTip(100, 'A', 'normal', 5, 0)).toBe(1200)
    expect(clubTip(100, 'A', 'normal', 0, FULL_TIPS_PER_DAY)).toBe(120)
    expect(clubTip(100, rankOf(0.1), 'hard', 0, 0)).toBe(0)
  })

  it('a des partitions jouables : dans l’ordre, sans deux notes au même endroit', () => {
    for (const track of clubTracks) {
      for (const level of CLUB_LEVELS) {
        const chart = track.charts[level]
        expect(chart.length).toBeGreaterThan(80)
        const ends = [0, 0, 0, 0]
        let previous = 0
        for (const [time, lane, hold] of chart) {
          expect(time).toBeGreaterThanOrEqual(previous)
          expect(time).toBeGreaterThan(ends[lane])
          expect(time).toBeLessThan(track.duration)
          ends[lane] = time + (hold ?? 0)
          previous = time
        }
      }
    }
  })
})
