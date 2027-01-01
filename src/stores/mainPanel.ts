import type { SfxId } from '~/data/sfx'
import type { ActivityPanel, ScenePanel } from '~/type/layout'
import type { ZoneId } from '~/type/zone'
import { defineStore } from 'pinia'
import { VF_ANCHOR } from '~/data/villageF'
import { ACTIVITY_PANELS } from '~/type/layout'

export type MainPanel = ScenePanel | ActivityPanel

/**
 * Whether a main panel is an activity, laid over the scene in full screen.
 *
 * @param panel - Panel to test.
 */
export function isActivityPanel(panel: MainPanel): panel is ActivityPanel {
  return (ACTIVITY_PANELS as readonly MainPanel[]).includes(panel)
}

export const useMainPanelStore = defineStore('mainPanel', () => {
  const zone = useZoneStore()
  const dex = useShlagedexStore()
  const battle = useBattleStore()
  const arena = useArenaStore()
  const audio = useAudioStore()
  const current = ref<MainPanel>('village')

  const isBattle = computed(() => current.value === 'battle' || current.value === 'trainerBattle')

  /** Scene matching the current zone, shown when no other scene was chosen. */
  const zoneScene = computed<ScenePanel>(() => {
    if (zone.current?.id === 'laboratory')
      return 'laboratory'
    return zone.current?.type === 'village'
      ? 'village'
      : 'battle'
  })

  /** Whether the current panel is an activity laid over the scene. */
  const isActivity = computed(() => isActivityPanel(current.value))

  /** Scene shown on the game screen: stays in place under an activity. */
  const scene = computed<ScenePanel>(() => {
    const panel = current.value
    return isActivityPanel(panel)
      ? zoneScene.value
      : panel
  })

  /** Activity shown over the scene, `null` when none is open. */
  const activity = computed<ActivityPanel | null>(() => {
    const panel = current.value
    return isActivityPanel(panel)
      ? panel
      : null
  })

  // Update the panel when the zone changes
  watch(
    [
      () => zone.current?.type,
      () => zone.current?.id,
    ],
    ([type, id]) => {
      if (id === 'laboratory') {
        current.value = 'laboratory'
        return
      }
      current.value = type === 'village'
        ? 'village'
        : 'battle'
    },
    { immediate: true },
  )

  const transitionSfx: Partial<Record<MainPanel, { enter: SfxId, leave: SfxId }>> = {
    shop: { enter: 'shop-enter', leave: 'shop-leave' },
    miniGame: { enter: 'mini-game-enter', leave: 'mini-game-leave' },
    poulailler: { enter: 'mini-game-enter', leave: 'mini-game-leave' },
    arena: { enter: 'arena-enter', leave: 'arena-leave' },
    dojo: { enter: 'mini-game-enter', leave: 'mini-game-leave' },
    breeding: { enter: 'mini-game-enter', leave: 'mini-game-leave' },
    bar: { enter: 'shop-enter', leave: 'shop-leave' },
    factory: { enter: 'mini-game-enter', leave: 'mini-game-leave' },
    casino: { enter: 'shop-enter', leave: 'shop-leave' },
    emmosuce: { enter: 'shop-enter', leave: 'shop-leave' },
    restHome: { enter: 'shop-enter', leave: 'shop-leave' },
    couch: { enter: 'shop-enter', leave: 'shop-leave' },
    palombiere: { enter: 'shop-enter', leave: 'shop-leave' },
    nightclub: { enter: 'shop-enter', leave: 'shop-leave' },
    workbench: { enter: 'shop-enter', leave: 'shop-leave' },
  }

  watch(current, (value, oldValue) => {
    if (value !== 'battle' && value !== 'trainerBattle')
      battle.stopLoop()

    const enter = transitionSfx[value]
    if (enter)
      audio.playSfx(enter.enter)

    if (oldValue) {
      const leave = transitionSfx[oldValue]
      if (leave)
        audio.playSfx(leave.leave)
    }
  })

  /** Le Village F est une île : on y va en bateau, par la route maritime de la carte. */
  function sail() {
    const villageF = useVillageFStore()
    const travel = useZoneTravelStore()
    const off = useAccessibilityStore().zoneTravelMode === 'off'
    if (off || travel.active || !villageF.found || !useLayoutStore().canOpenMap) {
      useVillageFWaves().reveal()
      audio.playSynthSfx('vfDock')
      return
    }
    travel.step(zone.currentId, 'village-f', { shortSea: villageF.sailed })
    villageF.sailed = true
  }

  /**
   * Quitte l'île pour une zone (le Pâturage Crado par défaut, comme on ressort
   * d'un village sur sa zone), en bateau quand le voyage est animé.
   */
  function leaveVillageF(to: ZoneId = VF_ANCHOR) {
    if (current.value !== 'villageF' || arena.inBattle)
      return
    const travel = useZoneTravelStore()
    const { canAccess } = useZoneAccess(toRef(dex, 'highestLevel'))
    const target = zone.zones.find(z => z.id === to)
    current.value = zoneScene.value
    if (!target || !canAccess(target))
      return
    zone.setZone(to)
    if (useAccessibilityStore().zoneTravelMode !== 'off' && !travel.active && useLayoutStore().canOpenMap)
      travel.step('village-f', to, { shortSea: true })
  }

  function showShop() {
    if (arena.inBattle)
      return
    current.value = 'shop'
  }

  function showBattle() {
    if (arena.inBattle)
      return
    if (dex.activeShlagemon)
      dex.activeShlagemon.hpCurrent = dex.maxHp(dex.activeShlagemon)
    current.value = 'battle'
  }

  function showTrainerBattle() {
    if (arena.inBattle)
      return
    if (dex.activeShlagemon)
      dex.activeShlagemon.hpCurrent = dex.maxHp(dex.activeShlagemon)
    current.value = 'trainerBattle'
  }

  function showMiniGame() {
    if (arena.inBattle)
      return
    current.value = 'miniGame'
  }

  function showPoulailler() {
    if (arena.inBattle)
      return
    current.value = 'poulailler'
  }

  function showDojo() {
    if (arena.inBattle)
      return
    current.value = 'dojo'
  }

  function showBreeding() {
    if (arena.inBattle)
      return
    current.value = 'breeding'
  }

  function showBar() {
    if (arena.inBattle)
      return
    current.value = 'bar'
  }

  function showFactory() {
    if (arena.inBattle)
      return
    current.value = 'factory'
  }

  function showCasino() {
    if (arena.inBattle)
      return
    current.value = 'casino'
  }

  function showEmmosuce() {
    if (arena.inBattle)
      return
    current.value = 'emmosuce'
  }

  function showRestHome() {
    if (arena.inBattle)
      return
    current.value = 'restHome'
  }

  function showCouch() {
    if (arena.inBattle)
      return
    current.value = 'couch'
  }

  function showPalombiere() {
    if (arena.inBattle)
      return
    current.value = 'palombiere'
  }

  function showNightclub() {
    if (arena.inBattle)
      return
    current.value = 'nightclub'
  }

  function showWorkbench() {
    if (arena.inBattle)
      return
    current.value = 'workbench'
  }

  function showVillageF() {
    if (arena.inBattle || !useAnomalyStore().active)
      return
    if (current.value === 'villageF')
      return
    current.value = 'villageF'
    sail()
  }

  function showArena() {
    if (arena.inBattle)
      return
    current.value = 'arena'
  }

  function showVillage() {
    if (arena.inBattle)
      return
    current.value = 'village'
  }

  function showLaboratory() {
    if (arena.inBattle)
      return
    current.value = 'laboratory'
  }

  function reset() {
    current.value = zoneScene.value
  }

  return {
    current,
    showShop,
    showBattle,
    showTrainerBattle,
    showMiniGame,
    showPoulailler,
    showDojo,
    showBreeding,
    showBar,
    showFactory,
    showCasino,
    showEmmosuce,
    showRestHome,
    showCouch,
    showPalombiere,
    showNightclub,
    showWorkbench,
    showArena,
    showVillageF,
    leaveVillageF,
    showVillage,
    showLaboratory,
    reset,
    isBattle,
    isActivity,
    scene,
    activity,
  }
}, {
  persist: {
    pick: ['current'],
    afterHydrate(ctx) {
      const store = ctx.store as ReturnType<typeof useMainPanelStore>
      const arenaStore = useArenaStore()
      const miniGameStore = useMiniGameStore()
      const zoneStore = useZoneStore()
      if (store.current === 'arena' && !arenaStore.inBattle)
        store.reset()
      if (
        store.current === 'trainerBattle'
        || store.current === 'poulailler'
        || store.current === 'dojo'
        || store.current === 'breeding'
        || store.current === 'bar'
        || store.current === 'factory'
        || store.current === 'casino'
        || store.current === 'emmosuce'
        || store.current === 'restHome'
        || store.current === 'couch'
        || store.current === 'palombiere'
        || store.current === 'nightclub'
        || store.current === 'workbench'
      ) {
        store.reset()
      }
      if (store.current === 'villageF' && !(useAnomalyStore().active && useVillageFStore().found))
        store.reset()
      if (store.current === 'laboratory' && zoneStore.current.id !== 'laboratory')
        store.reset()
      if (store.current === 'miniGame' && !miniGameStore.currentId)
        store.reset()
    },
  },
})
