import type { Ref } from 'vue'
import type { DexInfoLive } from '~/stores/dexInfoModal'
import type { DexShlagemon } from '~/type/shlagemon'
import { useDexDetailModalStore } from '~/stores/dexDetailModal'
import { useDexInfoModalStore } from '~/stores/dexInfoModal'

/**
 * Returns a callback opening the in-fight info sheet for the shlagemon: the
 * full one for the player's own, a reduced one for an opponent. `live` gives
 * the current HP, which the battle tracks outside the mon object.
 */
export function useInfoAction(
  mon: Ref<DexShlagemon>,
  belongsToPlayer: Ref<boolean>,
  live?: () => DexInfoLive,
) {
  const info = useDexInfoModalStore()
  const detail = useDexDetailModalStore()

  // La fiche d'un adversaire se ferme (animation du gabarit) quand il meurt, est
  // capturé, remplacé ou quand le combat disparaît (fuite, changement de zone).
  const closeIfShown = () => {
    if (info.isVisible && info.mon === mon.value && !info.own)
      info.close()
  }
  if (!belongsToPlayer.value || live) {
    watch(
      () => !belongsToPlayer.value && live && live().hp <= 0,
      (dead) => {
        if (dead)
          closeIfShown()
      },
    )
    watch(mon, (_next, prev) => {
      if (!belongsToPlayer.value && info.isVisible && info.mon === prev && !info.own)
        info.close()
    })
    onBeforeUnmount(() => {
      if (!belongsToPlayer.value)
        closeIfShown()
    })
  }
  return () => belongsToPlayer.value
    ? detail.open(mon.value, { fight: true, live })
    : info.open(mon.value, { own: false, live })
}
