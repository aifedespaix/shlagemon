import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ShlagemonImage from './Image.vue'

const stubs = {
  UiSmartPicture: { template: '<picture><img></picture>' },
}

describe('shlagemonImage', () => {
  it('applique la classe shiny seulement si shiny', () => {
    const on = mount(ShlagemonImage, {
      props: { id: 'a', shiny: true },
      global: { stubs },
    })
    const off = mount(ShlagemonImage, {
      props: { id: 'a' },
      global: { stubs },
    })
    expect(on.html()).toContain('shlagemon-image--shiny')
    expect(off.html()).not.toContain('shlagemon-image--shiny')
  })

  it('applique la classe ultra (et pas shiny) si ultra', () => {
    const w = mount(ShlagemonImage, {
      props: { id: 'a', shiny: true, ultra: true },
      global: { stubs },
    })
    expect(w.html()).toContain('shlagemon-image--ultra')
    expect(w.html()).not.toContain('shlagemon-image--shiny')
  })

  it('le style shiny est non scoped, statique (sans animation) et ne vise que les img de l\'image', () => {
    const src = readFileSync(join(__dirname, 'Image.vue'), 'utf8')
    const style = src.slice(src.indexOf('<style'))
    expect(style).not.toMatch(/scoped/)
    expect(style).toMatch(/\.shlagemon-image--shiny img\s*\{\s*filter:\s*hue-rotate\(180deg\)/)
    expect(style).not.toMatch(/animation|@keyframes/)
  })

  it('tout composant affichant un Shlagémon d\'instance passe :shiny à ShlagemonImage', () => {
    const files: string[] = []
    const walk = (d: string) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f)
        if (statSync(p).isDirectory())
          walk(p)
        else if (p.endsWith('.vue'))
          files.push(p)
      }
    }
    walk(join(__dirname, '..'))
    const missing: string[] = []
    for (const f of files) {
      const src = readFileSync(f, 'utf8')
      for (const m of src.matchAll(/<ShlagemonImage[\s\S]*?\/?>/g)) {
        const tag = m[0]
        const instance = /:id="[^"]*(?:\.base\.id|props\.id)"/.test(tag)
        if (instance && (!/:shiny=/.test(tag) || !/:ultra=/.test(tag)))
          missing.push(f.replace(`${join(__dirname, '..')}/`, ''))
      }
    }
    expect(missing).toEqual([])
  })
})
