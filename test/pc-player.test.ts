import { readFileSync } from 'node:fs'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import YAML from 'yaml'
import { useMusicLibraryStore } from '../src/stores/musicLibrary'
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

  const click = (wrapper: Awaited<ReturnType<typeof mountPlayer>>, label: string) =>
    wrapper.findAll('button').find(b => b.text().trim() === label || b.attributes('aria-label') === label)!.trigger('click')

  it('shows the three entries and lists the artists of the library', async () => {
    const wrapper = await mountPlayer()
    for (const label of ['Accueil', 'Rechercher', 'Bibliothèque'])
      expect(wrapper.text()).toContain(label)
    expect(wrapper.text()).not.toMatch(/Bibliothek|Künstler|Verlauf|Spiellisten/)
    await click(wrapper, 'Bibliothèque')
    await click(wrapper, 'Artistes')
    expect(wrapper.text()).toContain('DJ Algorithme & les Abonnés')
    wrapper.unmount()
  })

  it('searches, hides locked titles and plays an unlocked one', async () => {
    const wrapper = await mountPlayer()
    await click(wrapper, 'Rechercher')
    const input = wrapper.find('input[type="search"]')
    await input.setValue('Balkanaille')
    // Balkanaille is met at the cybercafé from the start
    const row = wrapper.findAll('li').find(r => r.text().includes('Patrick Balkanaille'))!
    await row.trigger('click')
    const player = useMusicPlayerStore()
    expect(player.status).toBe('playing')
    expect(player.currentId).toBe('character/patrick-balkanaille')
    wrapper.unmount()
  })

  it('shows a locked title as ??? with a hint, and does not play it', async () => {
    const wrapper = await mountPlayer()
    await click(wrapper, 'Bibliothèque')
    await click(wrapper, 'Albums')
    await wrapper.findAll('button').find(b => b.text().includes('Sommet des chefs'))!.trigger('click')
    expect(wrapper.text()).toContain('???')
    expect(wrapper.text()).toContain('Débloqué')
    const locked = wrapper.findAll('li').find(r => r.text().includes('???'))!
    await locked.trigger('click')
    expect(useMusicPlayerStore().active).toBe(false)
    wrapper.unmount()
  })

  it('creates a playlist from the add menu of a title, then finds the title in it', async () => {
    const wrapper = await mountPlayer()
    await click(wrapper, 'Rechercher')
    await wrapper.find('input[type="search"]').setValue('Balkanaille')
    const row = wrapper.findAll('li').find(r => r.text().includes('Patrick Balkanaille'))!
    await row.find('button[aria-label="Ajouter à une playlist"]').trigger('click')
    await click(wrapper, 'Nouvelle playlist')
    await wrapper.find('#sp-name').setValue('Mes bangers')
    await wrapper.find('form').trigger('submit')
    const library = useMusicLibraryStore()
    expect(library.playlists).toHaveLength(1)
    expect(library.playlists[0].tracks).toEqual(['character/patrick-balkanaille'])
    expect(wrapper.text()).toContain('Ajouté à « Mes bangers »')

    await click(wrapper, 'Bibliothèque')
    await wrapper.findAll('button').find(b => b.text().includes('Mes bangers'))!.trigger('click')
    expect(wrapper.text()).toContain('Patrick Balkanaille')
    wrapper.unmount()
  })

  it('adds to an existing playlist, renames it, removes the title and deletes it', async () => {
    const wrapper = await mountPlayer()
    const library = useMusicLibraryStore()
    const list = library.createPlaylist('Ancien nom')!
    await click(wrapper, 'Rechercher')
    await wrapper.find('input[type="search"]').setValue('Balkanaille')
    const row = wrapper.findAll('li').find(r => r.text().includes('Patrick Balkanaille'))!
    await row.find('button[aria-label="Ajouter à une playlist"]').trigger('click')
    await wrapper.findAll('button').find(b => b.text().includes('Ancien nom'))!.trigger('click')
    expect(library.playlists[0].tracks).toHaveLength(1)

    await click(wrapper, 'Bibliothèque')
    await wrapper.findAll('button').find(b => b.text().includes('Ancien nom'))!.trigger('click')
    await click(wrapper, 'Plus d\'options')
    await click(wrapper, 'Renommer')
    await wrapper.find('#sp-name').setValue('Nouveau nom')
    await wrapper.find('form').trigger('submit')
    expect(library.playlists[0].name).toBe('Nouveau nom')

    const track = wrapper.findAll('li').find(r => r.text().includes('Patrick Balkanaille'))!
    await track.find('button[aria-label="Plus d\'options"]').trigger('click')
    await click(wrapper, 'Retirer de cette playlist')
    expect(library.playlists[0].tracks).toHaveLength(0)
    expect(wrapper.text()).toContain('Cette playlist est vide')

    await click(wrapper, 'Plus d\'options')
    await click(wrapper, 'Supprimer')
    await wrapper.findAll('button').filter(b => b.text() === 'Supprimer').at(-1)!.trigger('click')
    expect(library.playlists.some(p => p.id === list.id)).toBe(false)
    wrapper.unmount()
  })

  it('adds a title to the queue', async () => {
    const wrapper = await mountPlayer()
    const player = useMusicPlayerStore()
    expect(player.enqueue('dojo')).toBe(false)
    expect(player.enqueue('character/patrick-balkanaille')).toBe(true)
    expect(player.active).toBe(true)
    expect(player.enqueue('character/caillou')).toBe(true)
    expect(player.queue).toEqual(['character/patrick-balkanaille', 'character/caillou'])
    wrapper.unmount()
  })
})
