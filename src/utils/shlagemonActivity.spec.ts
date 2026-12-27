import { describe, expect, it } from 'vitest'
import { resolveShlagemonActivity } from './shlagemonActivity'

const base = {
  expeditions: [],
  dojoJobs: {},
  breedingJobs: {},
  couchSeats: [],
  now: 1000,
}

describe('resolveShlagemonActivity', () => {
  it('retrouve un Shlagémon assis sur le canapé de Caillou', () => {
    const r = resolveShlagemonActivity('a', true, {
      ...base,
      couchSeats: [
        {
          monId: 'a',
          startedAt: 1000,
          from: 12,
          target: 10,
        },
      ],
    })
    expect(r).toMatchObject({ kind: 'couch', ready: false, remainingMs: 120_000 })
  })

  it('renvoie null pour un Shlagémon libre', () => {
    expect(resolveShlagemonActivity('a', false, base)).toBeNull()
    expect(resolveShlagemonActivity('a', undefined, base)).toBeNull()
  })

  it('détecte une expédition en cours avec le temps restant', () => {
    const r = resolveShlagemonActivity('a', true, {
      ...base,
      expeditions: [
        {
          monIds: ['a'],
          mission: 'shiny',
          endsAt: 5000,
        },
      ],
    })
    expect(r).toEqual({
      kind: 'expedition',
      mission: 'shiny',
      ready: false,
      remainingMs: 4000,
    })
  })

  it('détecte une expédition terminée', () => {
    const r = resolveShlagemonActivity('a', true, {
      ...base,
      expeditions: [
        {
          monIds: ['a'],
          mission: 'recon',
          endsAt: 500,
        },
      ],
    })
    expect(r?.ready).toBe(true)
    expect(r?.remainingMs).toBe(0)
  })

  it('détecte le dojo', () => {
    const r = resolveShlagemonActivity('a', true, {
      ...base,
      dojoJobs: {
        a: { endsAt: 3000, status: 'running', targetRarity: 40 },
      },
    })
    expect(r).toMatchObject({
      kind: 'dojo',
      targetRarity: 40,
      ready: false,
      remainingMs: 2000,
    })
  })

  it('détecte l\'élevage par monId', () => {
    const r = resolveShlagemonActivity('a', true, {
      ...base,
      breedingJobs: {
        fire: { monId: 'a', endsAt: 2000, status: 'completed' },
      },
    })
    expect(r).toMatchObject({ kind: 'breeding', ready: true })
  })

  it('retombe sur unknown si busy sans activité connue', () => {
    expect(resolveShlagemonActivity('a', true, base)?.kind).toBe('unknown')
  })
})
