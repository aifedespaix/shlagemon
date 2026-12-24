import type { SavageZoneId } from '~/type/zone'
import { defineStore } from 'pinia'

/**
 * Shortcut from a village to its wild zone, optionally straight into the
 * king's dialog. Same trip as the zone arrows; the king's scene opens once the
 * trip on the map is over (the combat panel would otherwise block the map).
 */
export const useKingShortcutStore = defineStore('kingShortcut', () => {
  const zone = useZoneStore()
  const arena = useArenaStore()
  const panel = useMainPanelStore()
  const progress = useZoneProgressStore()
  const trainerBattle = useTrainerBattleStore()
  const travel = useZoneTravelStore()
  const layout = useLayoutStore()
  const lock = useFeatureLockStore()
  const accessibility = useAccessibilityStore()

  /** Wild zone whose king must open when the trip ends. */
  const pendingKingZone = ref<SavageZoneId | null>(null)

  /** Not during an arena fight or a trainer fight, like the map. */
  const blocked = computed(() =>
    arena.inBattle
    || panel.current === 'trainerBattle'
    || panel.current === 'arena'
    || lock.areZonesLocked
    || travel.active,
  )

  /** Le joueur vient pour une revanche : un roi déjà vaincu reçoit quand même. */
  let again = false

  function openKing() {
    const id = pendingKingZone.value
    pendingKingZone.value = null
    if (!id || zone.currentId !== id || !progress.canFightKing(id) || (progress.isKingDefeated(id) && !again))
      return
    const king = zone.getKing(id)
    if (!king)
      return
    trainerBattle.setQueue([king])
    panel.showTrainerBattle()
  }

  watch(() => travel.active, (on) => {
    if (!on && pendingKingZone.value)
      nextTick(openKing)
  })

  /**
   * Goes to a wild zone. With `king`, opens the king's dialog on arrival when
   * the king can be fought.
   */
  function goTo(wildId: string, options: { king?: boolean, rematch?: boolean } = {}): boolean {
    if (blocked.value)
      return false
    const from = zone.currentId
    if (from !== wildId)
      zone.setZone(wildId)
    if (zone.currentId !== wildId)
      return false
    again = !!options.rematch
    pendingKingZone.value = options.king
      ? wildId as SavageZoneId
      : null
    if (from !== wildId && accessibility.zoneTravelMode !== 'off' && layout.canOpenMap)
      travel.step(from, wildId)
    if (!travel.active)
      nextTick(openKing)
    return true
  }

  return { blocked, goTo, pendingKingZone }
})
