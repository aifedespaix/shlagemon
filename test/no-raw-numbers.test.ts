import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Garde-fou : les nombres affichés passent par formatCompact / UiNum / useNumberFormat
 * (K, M, Md…). `toLocaleString` brut n'est pas abrégé, donc interdit.
 */
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory())
      walk(p, out)
    else if (/\.(?:vue|ts)$/.test(name) && !/\.(?:spec|test)\.ts$/.test(name))
      out.push(p)
  }
  return out
}

describe('nombres affichés', () => {
  it('n\'utilise pas toLocaleString brut dans src/', () => {
    const offenders = walk('src')
      .filter(f => !f.endsWith('useNotificationTime.ts')) // dates
      .filter(f => /\.toLocaleString\(/.test(readFileSync(f, 'utf8')))
    expect(offenders).toEqual([])
  })
})
