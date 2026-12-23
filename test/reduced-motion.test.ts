import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/** Feuilles appliquées avant le JS ou globales : elles gèrent elles-mêmes `.reduce-motion-off`. */
const ALLOWED = ['styles/animations.css', 'styles/app-loader.css']

describe('reduced motion', () => {
  it('lets the in-game choice override the system preference everywhere', () => {
    const offenders = (readdirSync('src', { recursive: true }) as string[])
      .filter(file => /\.(?:vue|css)$/.test(file) && !ALLOWED.includes(file.replaceAll('\\', '/')))
      // Les commentaires ne comptent pas.
      .filter(file => readFileSync(join('src', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').includes('@media (prefers-reduced-motion'))
    expect(offenders).toEqual([])
  })
})
