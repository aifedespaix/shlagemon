import type { ZoneId, ZoneType } from '~/type/zone'
import { defineStore } from 'pinia'
import { getArenaTrack, getCharacterTrack, getVillageTrack, getZoneBattleTrack, getZoneTrack, PALOMBIERE_MUSIC } from '~/data/music'
import { useZoneAccess } from '~/stores/zoneAccess'

export const useUIStore = defineStore('ui', () => {
  const mainPanel = useMainPanelStore()
  const zone = useZoneStore()
  const trainerBattle = useTrainerBattleStore()
  const arena = useArenaStore()
  const audio = useAudioStore()
  const travel = useZoneTravelStore()
  const app = useAppStore()
  const dialogStore = useDialogStore()
  const gameState = useGameStateStore()
  const inventory = useInventoryStore()
  const shlagedex = useShlagedexStore()
  const achievements = useAchievementsStore()
  const { accessibleZones } = useZoneAccess(toRef(shlagedex, 'highestLevel'))

  const isMobile = useMediaQuery('(max-width: 767px)')

  const showMainPanel = computed(() =>
    dialogStore.isDialogVisible
    || gameState.hasPokemon
    || zone.current.type === 'village',
  )
  const isInventoryVisible = computed(() => inventory.list.length > 0)
  const isShlagedexVisible = computed(() => shlagedex.shlagemons.length > 0)
  const isAchievementVisible = computed(() => achievements.hasAny || shlagedex.shlagemons.length > 0)

  /** Whether travelling is worth it: at least two zones are open. */
  const displayZonePanel = computed(() => isShlagedexVisible.value && accessibleZones.value.length >= 2)

  const displayGamePanel = computed(() => showMainPanel.value)

  const displayInventory = computed(() => isInventoryVisible.value && !isMobile.value)
  const displayAchievements = computed(() => isAchievementVisible.value && !isMobile.value)
  const displayDex = computed(() => isShlagedexVisible.value && !isMobile.value)

  const panelMusics: Partial<Record<MainPanel, string>> = {
    shop: '/audio/musics/shop.ogg',
    poulailler: '/audio/musics/poulailler.ogg',
    dojo: '/audio/musics/dojo.ogg',
    breeding: '/audio/musics/breeding.ogg',
    laboratory: '/audio/musics/laboratory/space.ogg',
    palombiere: PALOMBIERE_MUSIC,
    villageF: getVillageTrack('village-f'),
  }
  /** Musique d'un lieu précis d'un panneau (la chambre du Village F) : elle passe avant la sienne. */
  const placeMusic = ref<string | null>(null)

  /** Music of the screen shown, `undefined` when there is none to play (menu, trip). */
  function sceneTrack(): string | undefined {
    // Menu or trip in progress: the zone is not "entered" yet, so its music waits.
    if (app.outOfGame || travel.active)
      return undefined
    const panel = mainPanel.current
    const directTrack = (panel === 'villageF' && placeMusic.value) || panelMusics[panel]
    if (directTrack)
      return directTrack
    if (panel === 'battle')
      return getZoneBattleTrack(zone.current.id)
    if (panel === 'trainerBattle')
      return getCharacterTrack(trainerBattle.current?.character.id)
    if (panel === 'arena') {
      return getArenaTrack(arena.inBattle
        ? arena.arenaData?.id
        : 'preparation')
    }
    return getZoneTrack(zone.current.id, zone.current.type)
  }

  // Explicit tuple typing keeps arguments in sync when adding new sources
  watch<[MainPanel, ZoneId, string | undefined, ZoneType, boolean, boolean, boolean, string | null], true>(
    () => [
      mainPanel.current,
      zone.current.id,
      trainerBattle.current?.character.id,
      zone.current.type,
      arena.inBattle,
      travel.active,
      app.outOfGame,
      placeMusic.value,
    ],
    ([panel, zoneId, trainerCharId, , , travelling, menu]) => {
      if (menu || travelling) {
        audio.fadeOutMusic()
        return
      }
      const track = sceneTrack()
      if (track)
        audio.fadeToMusic(track)
      // A trainer or an arena not chosen yet has no music: nothing is missing.
      else if ((panel !== 'trainerBattle' || trainerCharId) && (panel !== 'arena' || arena.arenaData?.id))
        console.warn(`Missing music for ${panel} (${trainerCharId ?? zoneId})`)
    },
    { immediate: true },
  )

  return {
    isMobile,
    placeMusic,
    sceneTrack,
    displayDex,
    displayZonePanel,
    displayGamePanel,
    displayInventory,
    displayAchievements,
  }
})
