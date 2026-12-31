import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import MiniGame from '../src/components/panel/MiniGame.vue'
import RoomModal from '../src/components/room/Modal.vue'
import { getCharacterTrack } from '../src/data/music'
import { useAudioStore } from '../src/stores/audio'
import { useMiniGameStore } from '../src/stores/miniGame'

describe('musiques de la chambre et des mini-jeux', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('joue le thème d\'aife dans la chambre puis rend la musique d\'avant', async () => {
    const audio = useAudioStore()
    audio.fadeToMusic('/audio/musics/dojo.ogg')
    const wrapper = mount(RoomModal, {
      props: { modelValue: false },
      shallow: true,
    })
    await wrapper.setProps({ modelValue: true })
    expect(audio.currentTrack()).toBe(getCharacterTrack('aife'))
    await wrapper.setProps({ modelValue: false })
    expect(audio.currentTrack()).toBe('/audio/musics/dojo.ogg')
  })

  it('joue la musique des mini-jeux pendant la partie', async () => {
    const audio = useAudioStore()
    const mini = useMiniGameStore()
    mount(MiniGame, { shallow: true })
    mini.select('tictactoe')
    mini.play()
    await nextTick()
    expect(audio.currentTrack()).toBe('/audio/musics/games/mini-game.ogg')
  })
})
