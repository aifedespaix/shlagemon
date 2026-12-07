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
    const dir = `${process.cwd()}/src/components/battle/`
    for (const f of readdirSync(dir).filter(n => n.endsWith('.vue'))) {
      const src = readFileSync(dir + f, 'utf8')
      expect(src, f).not.toMatch(/:global\((?:[^()]|\([^()]*\))*\)\s+[.#\w]/)
    }
  })
})
