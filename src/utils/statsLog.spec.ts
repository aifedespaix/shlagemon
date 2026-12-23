import type { DayStat } from './statsLog'
import { describe, expect, it } from 'vitest'
import { dayKey } from './dayKey'
import { dayEntry, lastDays, MAX_STAT_DAYS, trainerTitle } from './statsLog'

describe('statsLog', () => {
  it('keeps a bounded daily journal', () => {
    const days: DayStat[] = []
    for (let i = 0; i < MAX_STAT_DAYS + 5; i++)
      dayEntry(days, `d${i}`, i)
    expect(days).toHaveLength(MAX_STAT_DAYS)
    expect(days.at(-1)?.species).toBe(MAX_STAT_DAYS + 4)
    expect(dayEntry(days, `d${MAX_STAT_DAYS + 4}`, 0)).toBe(days.at(-1))
  })

  it('fills the days without play', () => {
    const now = new Date(2026, 11, 23, 12).getTime()
    const list = lastDays([
      {
        d: dayKey(now),
        sec: 60,
        species: 1,
        earned: 0,
        wins: 0,
      },
    ], 30, now, dayKey)
    expect(list).toHaveLength(30)
    expect(list.at(-1)?.sec).toBe(60)
    expect(list[0]?.sec).toBe(0)
  })

  it('names the trainer after what they do most', () => {
    const hours = Array.from<number>({ length: 24 }).fill(0)
    const none = {
      wagered: 0,
      invested: 0,
      breedings: 0,
      gameWins: 0,
      shinies: 0,
      clicks: 0,
      fights: 0,
      hours,
    }
    expect(trainerTitle(none).noun).toBe('trainer')
    expect(trainerTitle({ ...none, wagered: 1e9 }).noun).toBe('gambler')
  })
})
