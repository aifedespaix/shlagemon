import { readFileSync } from 'node:fs'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import YAML from 'yaml'
import { musicAlbums, musicArtists } from '../src/data/musicCatalog'
import { useAnomalyStore } from '../src/stores/anomaly'
import { useMusicLibraryStore } from '../src/stores/musicLibrary'
import { useMusicPlayerStore } from '../src/stores/musicPlayer'
import { usePcFilesStore } from '../src/stores/pcFiles'
import { resolvePlaylistCover } from '../src/utils/playlistCover'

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

  it('shows the four entries and lists every artist and album on their page', async () => {
    const wrapper = await mountPlayer()
    for (const label of [
      'Accueil',
      'Artistes',
      'Albums',
      'Bibliothèque',
    ])
      expect(wrapper.text()).toContain(label)
    expect(wrapper.text()).not.toMatch(/Bibliothek|Künstler|Verlauf|Spiellisten/)
    await click(wrapper, 'Artistes')
    for (const artist of musicArtists.filter(a => !a.secret))
      expect(wrapper.text()).toContain(artist.name)
    await click(wrapper, 'Albums')
    for (const album of musicAlbums.filter(al => !al.artist.includes('anomalie')))
      expect(wrapper.text()).toContain(album.name)
    wrapper.unmount()
  })

  it('filters the albums page, and searches from anywhere without accents', async () => {
    const wrapper = await mountPlayer()
    const input = () => wrapper.find('input[type="search"]')
    await click(wrapper, 'Albums')
    await input().setValue('chefs sommet')
    expect(wrapper.text()).toContain('Sommet des chefs')
    expect(wrapper.text()).not.toContain('Lâchez un pouce')

    await click(wrapper, 'Accueil')
    await input().setValue('lachez')
    expect(wrapper.text()).toContain('Lâchez un pouce')
    await wrapper.findAll('button').find(b => b.text().includes('Lâchez un pouce'))!.trigger('click')
    expect(wrapper.find('h2').text()).toBe('Lâchez un pouce')
    await click(wrapper, 'Retour')
    expect(wrapper.text()).not.toContain('Sommet des chefs')
    await click(wrapper, 'Effacer la recherche')
    expect(wrapper.text()).toContain('Bonjour')
    wrapper.unmount()
  })

  it('searches, hides locked titles and plays an unlocked one', async () => {
    const wrapper = await mountPlayer()
    const input = wrapper.find('input[type="search"]')
    await input.setValue('Balkanusse')
    // Balkanusse is met at the cybercafé from the start
    const row = wrapper.findAll('li').find(r => r.text().includes('Patrick Balkanusse'))!
    await row.trigger('click')
    const player = useMusicPlayerStore()
    expect(player.status).toBe('playing')
    expect(player.currentId).toBe('character/patrick-balkanusse')
    wrapper.unmount()
  })

  it('shows a locked title as ??? with a hint, and does not play it', async () => {
    const wrapper = await mountPlayer()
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
    await wrapper.find('input[type="search"]').setValue('Balkanusse')
    const row = wrapper.findAll('li').find(r => r.text().includes('Patrick Balkanusse'))!
    await row.find('button[aria-label="Ajouter à une playlist"]').trigger('click')
    await click(wrapper, 'Nouvelle playlist')
    await wrapper.find('#sp-name').setValue('Mes bangers')
    await wrapper.find('form').trigger('submit')
    const library = useMusicLibraryStore()
    expect(library.playlists).toHaveLength(1)
    expect(library.playlists[0].tracks).toEqual(['character/patrick-balkanusse'])
    expect(wrapper.text()).toContain('Ajouté à « Mes bangers »')

    await click(wrapper, 'Bibliothèque')
    await wrapper.findAll('button').find(b => b.text().includes('Mes bangers'))!.trigger('click')
    expect(wrapper.text()).toContain('Patrick Balkanusse')
    wrapper.unmount()
  })

  it('adds to an existing playlist, renames it, removes the title and deletes it', async () => {
    const wrapper = await mountPlayer()
    const library = useMusicLibraryStore()
    const list = library.createPlaylist('Ancien nom')!
    await wrapper.find('input[type="search"]').setValue('Balkanusse')
    const row = wrapper.findAll('li').find(r => r.text().includes('Patrick Balkanusse'))!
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

    const track = wrapper.findAll('li').find(r => r.text().includes('Patrick Balkanusse'))!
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

  it('keeps the anomaly music secret until the anomaly has struck', async () => {
    const wrapper = await mountPlayer()
    await click(wrapper, 'Artistes')
    expect(wrapper.text()).not.toContain('L\'Orchestre de l\'Anomalie')
    useAnomalyStore().activate()
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('L\'Orchestre de l\'Anomalie')
    expect(useMusicLibraryStore().isUnlocked('anomaly/tragedie')).toBe(true)
    wrapper.unmount()
  })

  it('lets a playlist wear a chosen picture, a drawing included', async () => {
    const wrapper = await mountPlayer()
    const library = useMusicLibraryStore()
    const files = usePcFilesStore()
    const drawing = files.createImage('images', 'chef.png', 'e6144')
    library.createPlaylist('Ma liste')
    await click(wrapper, 'Bibliothèque')
    await wrapper.findAll('button').find(b => b.text().includes('Ma liste'))!.trigger('click')
    await click(wrapper, 'Changer l\'image')
    await click(wrapper, 'boule')
    expect(library.playlists[0].cover).toBe('wall:village-boule')
    await click(wrapper, 'Changer l\'image')
    expect(drawing.ok && resolvePlaylistCover(`file:${drawing.id}`)).toBeTruthy()
    await wrapper.findAll('button').find(b => b.text().startsWith('Automatique'))!.trigger('click')
    expect(library.playlists[0].cover).toBeUndefined()
    wrapper.unmount()
  })

  it('adds a title to the queue', async () => {
    const wrapper = await mountPlayer()
    const player = useMusicPlayerStore()
    expect(player.enqueue('dojo')).toBe(false)
    expect(player.enqueue('character/patrick-balkanusse')).toBe(true)
    expect(player.active).toBe(true)
    expect(player.enqueue('character/caillou')).toBe(true)
    expect(player.queue).toEqual(['character/patrick-balkanusse', 'character/caillou'])
    wrapper.unmount()
  })
})
