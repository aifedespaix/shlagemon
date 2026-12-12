import { readFileSync } from 'node:fs'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import YAML from 'yaml'
import { musicTracks } from '../src/data/musicCatalog'
import { useMusicPlayerStore } from '../src/stores/musicPlayer'

const fr = YAML.parse(readFileSync('locales/fr.yml', 'utf8'))

async function mountPlayer() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const { default: Player } = await import('../src/components/pc/Player.vue')
  const wrapper = mount(Player, {
    global: {
      plugins: [
        pinia,
        createI18n({
          legacy: false,
          locale: 'fr',
          messages: { fr },
          missingWarn: false,
          fallbackWarn: false,
        }),
      ],
    },
  })
  return wrapper
}

describe('splotireichy player', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('lists the artists, hides locked titles and plays an unlocked one', async () => {
    const wrapper = await mountPlayer()
    expect(wrapper.text()).toContain('Splotireichy')
    expect(wrapper.text()).toContain('DJ Algorithme & les Abonnés')

    const titles = wrapper.findAll('button').find(b => b.text() === 'Titel')!
    await titles.trigger('click')
    const rows = wrapper.findAll('li')
    expect(rows.length).toBe(musicTracks.length)
    expect(wrapper.text()).toContain('???')
    expect(wrapper.text()).not.toContain('Patrick Balkanaille ·')

    // Balkanaille is met at the cybercafé from the start
    const row = rows.find(r => r.text().includes('Patrick Balkanaille'))!
    await row.find('button').trigger('click')
    const player = useMusicPlayerStore()
    expect(player.status).toBe('playing')
    expect(player.currentId).toBe('character/patrick-balkanaille')
    wrapper.unmount()
  })

  it('creates a playlist and adds a track to it', async () => {
    const wrapper = await mountPlayer()
    await wrapper.findAll('button').find(b => b.text() === 'Spiellisten')!.trigger('click')
    await wrapper.findAll('button').find(b => b.text().includes('Nouvelle playlist'))!.trigger('click')
    await wrapper.find('input').setValue('Mes bangers')
    await wrapper.find('form').trigger('submit')
    expect(wrapper.text()).toContain('Mes bangers')
    wrapper.unmount()
  })
})
