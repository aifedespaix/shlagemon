import type { Trainer } from '~/type/trainer'
import { describe, expect, it } from 'vitest'
import { kings } from '~/data/kings'
import { adaptiveKingLevel, cloneForBattle, createTrainerRoster, KING_RARITY_GAP, trainerBossIndex, trainerMonLevel, trainerRarityRange } from './trainerRoster'

const king: Trainer = kings['route-du-nawak']

describe('trainerRarityRange', () => {
  it('puts a floor under kings only', () => {
    expect(trainerRarityRange(40, true)).toEqual({ min: 40 - KING_RARITY_GAP, max: 40 })
    expect(trainerRarityRange(40, false)).toEqual({ min: 1, max: 40 })
    expect(trainerRarityRange(5, true)).toEqual({ min: 1, max: 5 })
  })
})

describe('trainerMonLevel', () => {
  it('ends one level above the zone cap', () => {
    const last = king.shlagemons.length - 1
    expect(trainerMonLevel(king, last, 40)).toBe(41)
    expect(trainerMonLevel(king, 0, 40)).toBe(41 - last)
  })

  it('caps everything at 99 in the last zone', () => {
    expect(trainerMonLevel(king, 0, 99)).toBe(99)
  })

  it('keeps explicit levels', () => {
    const trainer: Trainer = {
      ...king,
      shlagemons: [
        { baseId: 'fantomanus', level: 7 },
      ],
    }
    expect(trainerMonLevel(trainer, 0, 40)).toBe(7)
  })
})

describe('createTrainerRoster duo kings', () => {
  it('fields near-max rarity from zone 60, even a bit above the wild max', () => {
    for (let i = 0; i < 20; i++) {
      const roster = createTrainerRoster(king, { zoneMaxLevel: 60, highestWildLevel: 60, isKing: true })
      for (const mon of roster) {
        expect(mon.rarity).toBeGreaterThanOrEqual(55)
        expect(mon.rarity).toBeLessThanOrEqual(70)
      }
    }
  })

  it('reaches 195-200 once the anomaly is active', () => {
    const roster = createTrainerRoster(king, {
      zoneMaxLevel: 90,
      highestWildLevel: 90,
      isKing: true,
      anomalyActive: true,
    })
    for (const mon of roster)
      expect(mon.rarity).toBeGreaterThanOrEqual(195)
  })

  it('leaves kings below zone 60 on the old range', () => {
    const roster = createTrainerRoster(king, { zoneMaxLevel: 59, highestWildLevel: 59, isKing: true })
    for (const mon of roster)
      expect(mon.rarity).toBeLessThanOrEqual(59)
  })
})

describe('createTrainerRoster', () => {
  it('rolls the whole team within the king rarity range', () => {
    for (let i = 0; i < 20; i++) {
      const roster = createTrainerRoster(king, { zoneMaxLevel: 40, highestWildLevel: 40, isKing: true })
      expect(roster).toHaveLength(king.shlagemons.length)
      for (const mon of roster) {
        expect(mon.rarity).toBeGreaterThanOrEqual(20)
        expect(mon.rarity).toBeLessThanOrEqual(40)
      }
    }
  })

  it('gives ordinary trainers a boss whose rarity equals its level', () => {
    const trainer: Trainer = {
      ...king,
      id: 'dresseur-test',
      shlagemons: ['roux-pas-cool', 'roux-pas-cool', 'roux-pas-cool'],
    }
    for (let i = 0; i < 20; i++) {
      const roster = createTrainerRoster(trainer, { zoneMaxLevel: 40, highestWildLevel: 40, isKing: false })
      const last = roster[roster.length - 1]
      expect(last.rarity).toBe(last.lvl)
    }
  })

  it('leaves kings and lone trainers without a boss', () => {
    expect(trainerBossIndex(1, false)).toBe(-1)
    expect(trainerBossIndex(4, true)).toBe(-1)
    expect(trainerBossIndex(3, false)).toBe(2)
  })

  it('skips unknown Shlagémons', () => {
    const trainer: Trainer = {
      ...king,
      shlagemons: ['nope', ...king.shlagemons],
    }
    const roster = createTrainerRoster(trainer, { zoneMaxLevel: 40, highestWildLevel: 40, isKing: true })
    expect(roster).toHaveLength(king.shlagemons.length)
  })
})

describe('cloneForBattle', () => {
  it('copies what the preview showed, at full health', () => {
    const [mon] = createTrainerRoster(king, { zoneMaxLevel: 40, highestWildLevel: 40, isKing: true })
    mon.hpCurrent = 1
    const copy = cloneForBattle(mon)
    expect(copy.id).not.toBe(mon.id)
    expect(copy.base.id).toBe(mon.base.id)
    expect(copy.rarity).toBe(mon.rarity)
    expect(copy.lvl).toBe(mon.lvl)
    expect(copy.sex).toBe(mon.sex)
    expect(copy.isShiny).toBe(mon.isShiny)
    expect(copy.attack).toBe(mon.attack)
    expect(copy.hpCurrent).toBe(copy.hp)
  })
})

describe('adaptiveKingLevel', () => {
  it('keeps the normal level when the player is not far ahead', () => {
    expect(adaptiveKingLevel(41, 0, 43)).toBe(41)
    expect(adaptiveKingLevel(41, 0, undefined)).toBe(41)
  })

  it('follows the player level minus two, last Shlagémon first', () => {
    expect(adaptiveKingLevel(41, 0, 50)).toBe(48)
    expect(adaptiveKingLevel(40, 1, 50)).toBe(47)
  })

  it('is capped at +10 over the normal level and at 99', () => {
    expect(adaptiveKingLevel(41, 0, 90)).toBe(51)
    expect(adaptiveKingLevel(95, 0, 99)).toBe(97)
    expect(adaptiveKingLevel(99, 0, 99)).toBe(99)
  })
})
