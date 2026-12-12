import { describe, expect, it } from 'vitest'
import { allShlagemons } from '~/data/shlagemons'
import { describeCaptureOrigin, normalizeCaptureOrigin } from './captureOrigin'
import { shlagedexSerializer } from './shlagedex-serialize'

const [a, b] = allShlagemons
const zones = [
  { id: 'z1', name: 'zone.key' },
]
const mon = (origin: unknown, base = a) => ({ base, captureOrigin: origin }) as any

describe('captureOrigin', () => {
  it('normalise les valeurs invalides en origine absente', () => {
    expect(normalizeCaptureOrigin(undefined)).toBeUndefined()
    expect(normalizeCaptureOrigin('x')).toBeUndefined()
    expect(normalizeCaptureOrigin({ source: 'inconnue' })).toBeUndefined()
    expect(normalizeCaptureOrigin({ zoneId: 'z1', baseId: a.id })).toEqual({ zoneId: 'z1', baseId: a.id })
    expect(normalizeCaptureOrigin({ source: 'egg' })).toEqual({ source: 'egg' })
  })

  it('décrit zone, source, évolution et inconnu', () => {
    expect(describeCaptureOrigin(mon(undefined), zones)).toEqual({ kind: 'unknown' })
    expect(describeCaptureOrigin(mon({ zoneId: 'nope' }), zones)).toEqual({ kind: 'unknown' })
    expect(describeCaptureOrigin(mon({ zoneId: 'z1', baseId: a.id }), zones)).toMatchObject({ kind: 'zone', zoneName: 'zone.key', formKey: undefined })
    expect(describeCaptureOrigin(mon({ zoneId: 'z1', baseId: b.id }), zones)).toMatchObject({ kind: 'zone', formKey: b.name })
    expect(describeCaptureOrigin(mon({ source: 'egg', baseId: a.id }), zones)).toMatchObject({ kind: 'source', source: 'egg' })
  })

  it('une ancienne sauvegarde se charge sans origine, une récente la conserve', () => {
    const raw = (extra: object) => JSON.stringify({
      shlagemons: [
        {
          id: 'm1',
          baseId: a.id,
          rarity: 1,
          lvl: 1,
          ...extra,
        },
      ],
      activeShlagemon: null,
      effects: [],
    })
    const old: any = shlagedexSerializer.deserialize(raw({}))
    expect(old.shlagemons[0].captureOrigin).toBeUndefined()
    const recent: any = shlagedexSerializer.deserialize(raw({
      captureOrigin: { zoneId: 'z1', baseId: a.id },
    }))
    expect(recent.shlagemons[0].captureOrigin).toEqual({ zoneId: 'z1', baseId: a.id })
    const again: any = shlagedexSerializer.deserialize(shlagedexSerializer.serialize(recent))
    expect(again.shlagemons[0].captureOrigin).toEqual({ zoneId: 'z1', baseId: a.id })
  })
})
