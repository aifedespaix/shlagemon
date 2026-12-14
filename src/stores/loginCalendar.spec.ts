import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { LOGIN_MIN_GAP_MS, loginRewardTier } from '~/data/loginCalendar/rewards'
import { useLoginCalendarStore } from '~/stores/loginCalendar'
import { useLootBoxStore } from '~/stores/lootBox'

const DAY = 24 * 60 * 60 * 1000
const t0 = new Date(2026, 0, 10, 10).getTime()

describe('loginCalendar', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('pays once a day and keeps the box', () => {
    const c = useLoginCalendarStore()
    expect(c.claim(t0)?.day).toBe(1)
    expect(c.claim(t0 + 1000)).toBeNull()
    expect(useLootBoxStore().pending).toHaveLength(1)
  })

  it('keeps progress after a missed day but resets the streak', () => {
    const c = useLoginCalendarStore()
    c.claim(t0)
    c.claim(t0 + DAY)
    expect(c.streak).toBe(2)
    c.claim(t0 + 4 * DAY)
    expect(c.total).toBe(3)
    expect(c.streak).toBe(1)
    expect(c.bestStreak).toBe(2)
  })

  it('refuses a clock moved back', () => {
    const c = useLoginCalendarStore()
    c.claim(t0)
    expect(c.canClaim(t0 - 2 * DAY)).toBe(false)
  })

  it('refuses a new day less than 12 h later', () => {
    const c = useLoginCalendarStore()
    c.claim(new Date(2026, 0, 10, 23).getTime())
    expect(c.canClaim(new Date(2026, 0, 11, 1).getTime())).toBe(false)
    expect(c.canClaim(new Date(2026, 0, 11, 12).getTime())).toBe(true)
  })

  it('scales boxes over the cycle', () => {
    expect(loginRewardTier(1)).toBe('normal')
    expect(loginRewardTier(5)).toBe('rare')
    expect(loginRewardTier(10)).toBe('epic')
    expect(loginRewardTier(30)).toBe('legendary')
  })

  it('gives the next availability: midnight, or the 12 h gap after a late claim', () => {
    const c = useLoginCalendarStore()
    expect(c.nextAvailableAt(1000)).toBe(1000)
    const morning = new Date(2026, 0, 10, 8).getTime()
    c.claim(morning)
    expect(c.nextAvailableAt(morning + 1000)).toBe(new Date(2026, 0, 11).getTime())
    const late = new Date(2026, 0, 11, 23).getTime()
    c.claim(late)
    expect(c.nextAvailableAt(late + 1000)).toBe(late + LOGIN_MIN_GAP_MS)
  })
})
