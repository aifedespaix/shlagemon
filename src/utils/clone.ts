import type { DexShlagemon } from '~/type'

export function cloneDexShlagemon(mon: DexShlagemon): DexShlagemon {
  return {
    ...mon,
    base: mon.base,
    baseStats: { ...mon.baseStats },
    // Les potions de soin se consomment en combat : la copie a les siennes.
    kit: mon.kit && { ...mon.kit },
  }
}
