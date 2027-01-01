import type { SfxId } from '~/data/sfx'
import type { SoundCategory } from '~/data/soundCategories'
import type { AudioSettings } from '~/type'
import type { HitSfxKind } from '~/utils/hitSfx'
import type { LabMood, LabScore } from '~/utils/laboratoryScore'
import type { LabSfxKind, LabSfxOptions } from '~/utils/laboratorySfx'
import type { PcSfxKind } from '~/utils/pcSfx'
import type { ShopSfxKind } from '~/utils/shopSfx'
import type { SynthSfxKind } from '~/utils/synthSfx'
import type { VfPlace } from '~/utils/villageF/ambience'
import type { VfSfxKind } from '~/utils/villageF/sfx'
import { Howl, Howler } from 'howler'
import { defineStore, skipHydrate } from 'pinia'
import { preloadSfx } from '~/data/sfx'
import { fileSfxCategory, LAB_SFX_CATEGORY, SOUND_CATEGORIES, SYNTH_SFX_CATEGORY } from '~/data/soundCategories'
import { isHitSfx, playHitSfx } from '~/utils/hitSfx'
import { startLabScore as startScore } from '~/utils/laboratoryScore'
import { playLabSfx as playLab, startLabAmbient } from '~/utils/laboratorySfx'
import { isPcSfx, playPcSfx } from '~/utils/pcSfx'
import { isShopSfx, playShopSfx } from '~/utils/shopSfx'
import { isLootSfx, playSynthSfx as playSynth } from '~/utils/synthSfx'
import { startAmbience } from '~/utils/villageF/ambience'
import { isVfSfx, playVfSfx } from '~/utils/villageF/sfx'

function getTrackSrc(howl: Howl): string | undefined {
  return (howl as unknown as { _src?: string })._src
}

/**
 * Audio store handling music and sound effects playback.
 *
 * When running on the server, audio assets are not loaded and any attempt to
 * play sounds becomes a no-op so the store remains fully serializable.
 */
export const useAudioStore = defineStore('audio', () => {
  const settings = reactive<AudioSettings>({
    musicVolume: 0.5,
    sfxVolume: 0.7,
    isMusicEnabled: true,
    isSfxEnabled: true,
    mutedCategories: [],
  })
  const { musicVolume, sfxVolume, isMusicEnabled, isSfxEnabled, mutedCategories } = toRefs(settings)
  const isServer = import.meta.env.SSR
  const currentMusic = shallowRef<Howl | null>(null)
  /** Part du volume choisi laissée à la musique, quand un écran a besoin qu'on entende autre chose. */
  let duck = 1
  const musicLevel = () => musicVolume.value * duck
  const sfxMap: Record<SfxId, Howl> = isServer
    ? ({} as Record<SfxId, Howl>)
    : preloadSfx()

  const tracks = {
    battle: [
      '/audio/musics/battle/battle-a.ogg',
      '/audio/musics/battle/battle-b.ogg',
      '/audio/musics/battle/battle-c.ogg',
      '/audio/musics/battle/battle-d.ogg',
    ],
    trainers: [
      '/audio/musics/trainers/trainer-a.ogg',
      '/audio/musics/trainers/trainer-b.ogg',
      '/audio/musics/trainers/trainer-c.ogg',
      '/audio/musics/trainers/trainer-d.ogg',
    ],
    villages: [
      '/audio/musics/villages/village-a.ogg',
      '/audio/musics/villages/village-b.ogg',
      '/audio/musics/villages/village-c.ogg',
    ],
  } as const

  const buySfx: SfxId[] = [
    'buy-buy-a',
    'buy-buy-b',
    'buy-buy-c',
    'buy-buy-d',
    'buy-buy-e',
  ]
  let lastBuyIndex = -1

  const typingSfx: SfxId[] = [
    'typing-type-1',
    'typing-type-2',
    'typing-type-3',
    'typing-type-4',
  ]
  let lastTypingIndex = -1

  function randomTrack(category: keyof typeof tracks) {
    const list = tracks[category]
    return list[Math.floor(Math.random() * list.length)]
  }

  /**
   * Tells the music library which music the game plays. Loaded on demand: the
   * library reads the game's progress, and importing it here would tie the
   * audio store to half of the stores.
   */
  function noteHeard(track: string) {
    import('~/stores/musicLibrary').then(m => m.useMusicLibraryStore().hear(track)).catch(() => {})
  }

  function createMusic(src: string, loop = true, volume = musicLevel()) {
    if (import.meta.env.VITEST || isServer) {
      const stub = {
        _src: src,
        play: () => {},
        pause: () => {},
        stop: () => {},
        unload: () => {},
        volume: () => {},
        fade: () => {},
        once: () => {},
        on: () => {},
      }
      return stub as unknown as Howl
    }
    const music = new Howl({
      src: [src],
      volume,
      loop,
      onplayerror: () => {
        music.once('unlock', () => music.play())
      },
    })
    return music
  }

  /**
   * Plays a music. With `loop: false` it plays once and calls `onEnd`, which
   * the Splotireichy player uses to go on to the next track.
   */
  function playMusic(track: string, options: { loop?: boolean, onEnd?: () => void } = {}) {
    if (isServer)
      return
    stopMusic()
    // Vite auto import path public
    track = track.replace('/public', '')
    noteHeard(track)
    currentMusic.value = createMusic(track, options.loop ?? true)
    if (options.onEnd)
      currentMusic.value.once('end', options.onEnd)
    if (!import.meta.env.VITEST && isMusicEnabled.value) {
      const music = currentMusic.value
      // Le volume visé a pu changer pendant le chargement.
      music.once('play', () => music.volume(musicLevel()))
      music.play()
    }
  }

  /** Pauses the current music, to be resumed where it stopped. */
  function pauseMusic() {
    currentMusic.value?.pause()
  }

  /** Une piste déjà en lecture n'est pas relancée : Howler en jouerait une seconde par-dessus. */
  function resumeMusic() {
    const music = currentMusic.value
    if (!import.meta.env.VITEST && isMusicEnabled.value && music && !music.playing()) {
      music.volume(musicLevel())
      music.play()
    }
  }

  /**
   * Baisse la musique en fondu sans toucher au réglage du joueur ; `1` la rend
   * à son volume. Le facteur vaut aussi pour les morceaux suivants.
   */
  function duckMusic(factor: number, seconds = 0.4) {
    if (duck === factor)
      return
    duck = factor
    const music = currentMusic.value
    if (isServer || import.meta.env.VITEST || !music || music.state() !== 'loaded')
      return
    if (music.playing())
      music.fade(music.volume(), musicLevel(), seconds * 1000)
    else
      music.volume(musicLevel())
  }

  let fadeTimer: ReturnType<typeof useTimeoutFn> | null = null
  let fadingOut: Howl | null = null

  /** Stops at once the music a previous crossfade was still fading out. */
  function dropFadingMusic() {
    fadeTimer?.stop()
    fadeTimer = null
    fadingOut?.stop()
    fadingOut?.unload()
    fadingOut = null
  }

  function fadeToMusic(track: string) {
    if (isServer)
      return
    if (!currentMusic.value) {
      playMusic(track)
      return
    }

    if (getTrackSrc(currentMusic.value) === track)
      return

    dropFadingMusic()

    noteHeard(track)
    const old = currentMusic.value
    const next = createMusic(track, true, isMusicEnabled.value
      ? 0
      : musicLevel())

    if (import.meta.env.VITEST) {
      old.stop()
      old.unload()
      currentMusic.value = next
      return
    }

    if (isMusicEnabled.value) {
      // Le fondu attend la lecture : pendant le chargement, le volume visé a pu changer.
      next.once('play', () => {
        if (currentMusic.value !== next)
          return
        next.fade(0, musicLevel(), 1000)
        next.once('fade', () => {
          if (currentMusic.value === next)
            next.volume(musicLevel())
        })
      })
      next.play()
      old.fade(old.volume(), 0, 1000)
      fadingOut = old
      fadeTimer = useTimeoutFn(() => {
        fadingOut?.stop()
        fadingOut?.unload()
        fadingOut = null
        fadeTimer = null
      }, 1000)
    }
    else {
      old.stop()
      old.unload()
    }

    currentMusic.value = next
  }

  /** Source of the music being played, if any. */
  function currentTrack(): string | undefined {
    return currentMusic.value
      ? getTrackSrc(currentMusic.value)
      : undefined
  }

  /** Fades the current music out and drops it, so the next `fadeToMusic` starts a fresh one. */
  function fadeOutMusic() {
    if (isServer || !currentMusic.value)
      return
    const old = currentMusic.value
    currentMusic.value = null
    if (import.meta.env.VITEST || !isMusicEnabled.value) {
      old.stop()
      old.unload()
      return
    }
    old.fade(old.volume(), 0, 600)
    setTimeout(() => {
      old.stop()
      old.unload()
    }, 600)
  }

  function playRandomMusic(category: keyof typeof tracks) {
    if (isServer)
      return
    playMusic(randomTrack(category))
  }

  function fadeToRandomMusic(category: keyof typeof tracks) {
    if (isServer)
      return
    fadeToMusic(randomTrack(category))
  }

  function stopMusic() {
    if (isServer)
      return
    // Sans cela, la piste en train de s'éteindre restait en boucle, inaudible.
    dropFadingMusic()
    if (!currentMusic.value)
      return
    currentMusic.value.stop()
    currentMusic.value.unload()
    currentMusic.value = null
  }

  /** Whether effects of this category are heard: effects on and category kept. */
  function allows(category: SoundCategory) {
    return isSfxEnabled.value && !mutedCategories.value.includes(category)
  }

  /** Keeps only these categories, and turns the effects on. */
  function keepOnly(kept: readonly SoundCategory[]) {
    mutedCategories.value = SOUND_CATEGORIES.filter(c => !kept.includes(c))
    isSfxEnabled.value = true
  }

  function setCategory(category: SoundCategory, enabled: boolean) {
    const others = mutedCategories.value.filter(c => c !== category)
    mutedCategories.value = enabled
      ? others
      : [...others, category]
    if (enabled)
      isSfxEnabled.value = true
  }

  /**
   * Plays a recorded effect. `category` overrides the one of the file, for a
   * sound reused elsewhere (typing on the PC, a drink in its chat…); `null`
   * plays it whatever is muted (volume preview).
   */
  function playSfx(id: SfxId, options: { loop?: boolean, rate?: number, category?: SoundCategory | null } = {}) {
    const category = options.category === undefined
      ? fileSfxCategory(id)
      : options.category
    if (isServer || import.meta.env.VITEST || !isSfxEnabled.value || (category && !allows(category)))
      return undefined
    const sound = sfxMap[id]
    if (!sound)
      return undefined
    const soundId = sound.play()
    sound.volume(sfxVolume.value, soundId)
    if (typeof options.rate === 'number')
      sound.rate(options.rate, soundId)
    if (options.loop)
      sound.loop(true, soundId)
    return soundId
  }

  /**
   * Plays a synthesised combat sound (see `utils/synthSfx`), following the
   * sound-effect volume and mute settings. Uses Howler's audio context so it
   * shares the same unlock and master volume as the other effects.
   */
  function playSynthSfx(kind: SynthSfxKind | HitSfxKind | PcSfxKind | ShopSfxKind | VfSfxKind, category: SoundCategory | null = SYNTH_SFX_CATEGORY[kind]) {
    if (isServer || import.meta.env.VITEST || !isSfxEnabled.value || (category && !allows(category)))
      return
    const ctx = Howler.ctx
    const destination = Howler.masterGain
    if (!ctx || !destination)
      return
    // Les loot boxes ont leur propre gain de présence (LOOT_GAIN) : pleine échelle.
    const volume = sfxVolume.value * (isLootSfx(kind)
      ? 1
      : 0.6)
    const play = () => {
      if (isPcSfx(kind))
        playPcSfx(ctx, destination, kind, volume)
      else if (isShopSfx(kind))
        playShopSfx(ctx, destination, kind, volume)
      else if (isVfSfx(kind))
        playVfSfx(ctx, destination, kind, volume)
      else if (isHitSfx(kind))
        playHitSfx(ctx, destination, kind, volume)
      else
        playSynth(ctx, destination, kind, volume)
    }
    if (ctx.state === 'running') {
      play()
      return
    }
    // Contexte suspendu (mobile avant le premier geste, onglet repris) : on
    // le réveille depuis le geste en cours et on joue dès qu'il tourne.
    if (ctx.state === 'suspended')
      ctx.resume().then(play).catch(() => {})
  }

  /**
   * Joue un son du labo (synthèse en couches), au volume des effets.
   *
   * @param kind - Son à jouer.
   * @param options - Placement stéréo et puissance.
   */
  function playLabSfx(kind: LabSfxKind, options: LabSfxOptions = {}, preview = false) {
    if (isServer || import.meta.env.VITEST || !isSfxEnabled.value || (!preview && !allows(LAB_SFX_CATEGORY[kind])))
      return
    const ctx = Howler.ctx
    const destination = Howler.masterGain
    if (!ctx || !destination)
      return
    const volume = sfxVolume.value * 0.8
    if (ctx.state === 'running')
      playLab(ctx, destination, kind, volume, options)
    else if (ctx.state === 'suspended')
      ctx.resume().then(() => playLab(ctx, destination, kind, volume, options)).catch(() => {})
  }

  let stopLabAmbient: (() => void) | null = null

  /** Lance l'ambiance de bataille lointaine du labo (sans effet si déjà lancée ou coupée). */
  function startLabAmbience() {
    if (isServer || import.meta.env.VITEST || !allows('spaceShips') || stopLabAmbient)
      return
    const ctx = Howler.ctx
    const destination = Howler.masterGain
    if (!ctx || !destination || ctx.state !== 'running')
      return
    stopLabAmbient = startLabAmbient(ctx, destination, sfxVolume.value * 0.5)
  }

  /** Coupe l'ambiance du labo. */
  function stopLabAmbience() {
    stopLabAmbient?.()
    stopLabAmbient = null
  }

  let vfAmbience: ReturnType<typeof startAmbience> | null = null
  let vfPlace: VfPlace | null = null

  /** Son d'ambiance d'un lieu du Village F : un seul à la fois, `null` le coupe. */
  function setVfAmbience(place: VfPlace | null) {
    if (place === vfPlace && (vfAmbience || !place))
      return
    vfAmbience?.stop()
    vfAmbience = null
    vfPlace = place
    const ctx = Howler.ctx
    if (!place || isServer || import.meta.env.VITEST || !allows('village') || !ctx || !Howler.masterGain)
      return
    vfAmbience = startAmbience(ctx, Howler.masterGain, sfxVolume.value, place)
  }

  // Coupée puis rallumée dans les réglages, l'ambiance suit sans quitter le lieu.
  watch(() => allows('village'), () => {
    const place = vfPlace
    setVfAmbience(null)
    setVfAmbience(place)
  })
  watch(sfxVolume, v => vfAmbience?.setVolume(v))

  let labScore: LabScore | null = null

  /**
   * Lance la bande originale adaptative du labo à la place de la musique de zone
   * (sans effet si la musique est coupée).
   */
  function startLabScore() {
    if (isServer || import.meta.env.VITEST || !isMusicEnabled.value || labScore)
      return
    const ctx = Howler.ctx
    const destination = Howler.masterGain
    if (!ctx || !destination || ctx.state !== 'running')
      return
    fadeOutMusic()
    labScore = startScore(ctx, destination, musicVolume.value * 0.7, destination, sfxVolume.value * 0.8, kind => allows(LAB_SFX_CATEGORY[kind]))
  }

  /** Change l'humeur de la bande originale du labo (effective à la mesure suivante). */
  function setLabMood(mood: LabMood) {
    labScore?.setMood(mood)
  }

  /** Arrête la bande originale du labo. */
  function stopLabScore() {
    labScore?.stop()
    labScore = null
  }

  watch(musicVolume, (volume) => {
    labScore?.setVolume(volume * 0.7)
  })
  watch(isMusicEnabled, (enabled) => {
    if (!enabled)
      stopLabScore()
  })

  function stopSfx(id: SfxId, soundId?: number) {
    if (isServer)
      return
    const sound = sfxMap[id]
    if (!sound)
      return
    if (typeof soundId === 'number')
      sound.stop(soundId)
    else
      sound.stop()
    sound.loop(false)
  }

  function playBuySfx() {
    let index = Math.floor(Math.random() * buySfx.length)
    if (index === lastBuyIndex)
      index = (index + 1) % buySfx.length
    lastBuyIndex = index
    playSfx(buySfx[index])
  }

  function playTypingSfx(category?: SoundCategory | null) {
    let index = Math.floor(Math.random() * typingSfx.length)
    if (index === lastTypingIndex)
      index = (index + 1) % typingSfx.length
    lastTypingIndex = index
    playSfx(typingSfx[index], { category })
  }

  function reset() {
    musicVolume.value = 0.5
    sfxVolume.value = 0.7
    isMusicEnabled.value = true
    isSfxEnabled.value = true
    mutedCategories.value = []
  }

  watch(musicVolume, (v) => {
    if (currentMusic.value)
      currentMusic.value.volume(v * duck)
  })

  watch(sfxVolume, (v) => {
    Object.values(sfxMap).forEach(s => s.volume(v))
  })

  // A category muted while one of its sounds loops (potion, TV, lab) stops it.
  watch(mutedCategories, (muted) => {
    for (const [id, sound] of Object.entries(sfxMap) as [SfxId, Howl][]) {
      if (muted.includes(fileSfxCategory(id)))
        sound.stop()
    }
    if (muted.includes('spaceShips'))
      stopLabAmbience()
  })

  watch(isMusicEnabled, (enabled) => {
    if (!currentMusic.value)
      return
    if (enabled)
      resumeMusic()
    else
      currentMusic.value.pause()
  })

  watch(isSfxEnabled, (enabled) => {
    if (!enabled)
      Object.values(sfxMap).forEach(s => s.stop())
  })

  return {
    musicVolume,
    sfxVolume,
    isMusicEnabled,
    isSfxEnabled,
    mutedCategories,
    allows,
    keepOnly,
    setCategory,
    currentMusic: isServer
      ? skipHydrate(currentMusic)
      : currentMusic,
    playMusic,
    fadeToMusic,
    fadeOutMusic,
    currentTrack,
    playRandomMusic,
    fadeToRandomMusic,
    stopMusic,
    playSfx,
    playSynthSfx,
    playLabSfx,
    startLabAmbience,
    startLabScore,
    setLabMood,
    stopLabScore,
    stopLabAmbience,
    pauseMusic,
    resumeMusic,
    duckMusic,
    setVfAmbience,
    stopSfx,
    playBuySfx,
    playTypingSfx,
    reset,
  }
}, {
  persist: {
    pick: [
      'musicVolume',
      'sfxVolume',
      'isMusicEnabled',
      'isSfxEnabled',
      'mutedCategories',
    ],
  },
})
