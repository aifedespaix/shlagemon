import type { Ref } from 'vue'
import type { DexInfoLive } from '~/stores/dexInfoModal'
import type { DexShlagemon } from '~/type/shlagemon'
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
  return () => info.open(mon.value, { own: belongsToPlayer.value, live })
}
