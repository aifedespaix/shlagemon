import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { kings } from '~/data/kings'
import {
  AMBUSH_CHANCE,
  AMBUSH_MIN_GAP,
  ambushLevel,
  ambushRarity,
  ambushTrainerFrom,
  createAmbushRoster,
  isAmbush,
  shouldAmbush,
} from './ambush'

describe('attaques surprises', () => {
  it('ne se déclenche jamais avant l\'écart minimum', () => {
    expect(shouldAmbush(AMBUSH_MIN_GAP - 1, 0, 0)).toBe(false)
    expect(shouldAmbush(AMBUSH_MIN_GAP, 0, 0)).toBe(true)
  })

  it('le répit après un refus allonge l\'écart', () => {
    expect(shouldAmbush(AMBUSH_MIN_GAP, 15, 0)).toBe(false)
    expect(shouldAmbush(AMBUSH_MIN_GAP + 15, 15, 0)).toBe(true)
  })

  it('suit la chance par combat', () => {
    expect(shouldAmbush(50, 0, AMBUSH_CHANCE - 0.001)).toBe(true)
    expect(shouldAmbush(50, 0, AMBUSH_CHANCE + 0.001)).toBe(false)
  })

  it('un dresseur d\'attaque a ses dialogues et n\'est pas un roi', () => {
    const t = ambushTrainerFrom(kings['ravin-fesse-molle'])
    expect(isAmbush(t)).toBe(true)
    expect(t.id.startsWith('king-')).toBe(false)
    expect(t.reward).toBe(0)
    expect(t.dialogBefore).toBe('data.ambush.marine-lahaine.before')
    expect(t.shlagemons.length).toBeLessThanOrEqual(3)
  })

  it('niveaux et raretés restent dans la plage d\'anomalie', () => {
    expect(ambushLevel(10, 0)).toBe(100)
    expect(ambushLevel(500, 0)).toBe(200)
    expect(ambushLevel(200, 2)).toBeLessThan(ambushLevel(200, 0))
    for (const roll of [0, 0.5, 0.999]) {
      const r = ambushRarity(200, 0, roll)
      expect(r).toBeGreaterThanOrEqual(100)
      expect(r).toBeLessThanOrEqual(200)
    }
  })

  it('chaque roi a ses trois répliques d\'attaque', () => {
    const fr = parse(readFileSync('locales/fr.yml', 'utf8')) as any
    for (const king of Object.values(kings)) {
      const lines = fr.data?.ambush?.[king.character.id]
      expect(lines, king.character.id).toBeTruthy()
      for (const k of ['before', 'after', 'defeat'])
        expect(typeof lines[k]).toBe('string')
    }
  })

  it('compose une équipe de niveau 100+', () => {
    const t = ambushTrainerFrom(kings['plaine-kekette'])
    const roster = createAmbushRoster(t, 180, () => 0.5)
    expect(roster.length).toBeGreaterThan(0)
    for (const mon of roster) {
      expect(mon.lvl).toBeGreaterThanOrEqual(100)
      expect(mon.rarity).toBeGreaterThanOrEqual(100)
    }
  })
})
