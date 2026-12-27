import { describe, expect, it } from 'vitest'
import { allItems } from '../src/data/items'
import { cofounderBat } from '../src/data/items/wearables/craftGear'
import { xmasSweater } from '../src/data/items/wearables/festival'
import { wearableEffect } from '../src/utils/itemEffect'

const t = (key: string, params: Record<string, unknown>) => `${key}:${params.percent ?? ''}`

describe('wearableEffect', () => {
  it('reads the bonus from the data for crafted gear instead of its flavour text', () => {
    expect(wearableEffect(cofounderBat, t)).toBe('data.items.wearableStat.attack:60')
  })

  it('keeps the explanation for items without a single stat', () => {
    expect(wearableEffect(xmasSweater, t)).toBe(`${xmasSweater.details}:`)
  })

  it('gives every wearable either a stat or a detailed explanation', () => {
    for (const item of allItems.filter(i => 'wearable' in i && i.wearable))
      expect('effectType' in item || 'details' in item, item.id).toBe(true)
  })
})
