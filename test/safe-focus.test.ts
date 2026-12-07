import { describe, expect, it, vi } from 'vitest'
import { resolveFocusable, safeFocus } from '../src/utils/focus'

describe('safeFocus', () => {
  it('focuses a DOM element', () => {
    const el = {
      focus: vi.fn(),
    }
    safeFocus(el)
    expect(el.focus).toHaveBeenCalledOnce()
  })

  it('uses $el of a component instance', () => {
    const el = {
      focus: vi.fn(),
    }
    safeFocus({ $el: el })
    expect(el.focus).toHaveBeenCalledOnce()
  })

  it('never throws on null, undefined or non-focusable values', () => {
    expect(() => safeFocus(null)).not.toThrow()
    expect(() => safeFocus(undefined)).not.toThrow()
    expect(() => safeFocus({})).not.toThrow()
    expect(() => safeFocus({ focus: 1 })).not.toThrow()
    expect(resolveFocusable({ $el: null })).toBeNull()
  })
})

describe('scoped :global() selectors', () => {
  it('never leave a bare :global(html…) / :global(.dark) prefix before a descendant', async () => {
    // Dans un <style scoped>, `:global(html.x) .y` est compilé en `html.x` seul :
    // les déclarations (display:none…) s'appliquaient à <html> → écran blanc.
    const { readdirSync, readFileSync } = await import('node:fs')
    const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap(e =>
      e.isDirectory()
        ? walk(`${dir}/${e.name}`)
        : e.name.endsWith('.vue')
          ? [`${dir}/${e.name}`]
          : [])
    for (const f of walk(`${process.cwd()}/src`)) {
      const src = readFileSync(f, 'utf8')
      expect(src, f).not.toMatch(/:global\((?:[^()]|\([^()]*\))*\)\s+[.#\w]/)
    }
  })
})
