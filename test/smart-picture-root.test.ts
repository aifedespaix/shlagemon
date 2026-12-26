import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('racine de UiSmartPicture', () => {
  // Un commentaire avant <picture> survit au build : les styles `scoped` des parents
  // (le K.O. des Shlagémons, entre autres) ne s'appliquent alors plus en production.
  it('est le <picture> lui-même, sans commentaire devant', () => {
    const sfc = readFileSync('src/components/ui/SmartPicture.vue', 'utf8')
    expect(sfc).toMatch(/<template>\s*<picture\b/)
  })
})
