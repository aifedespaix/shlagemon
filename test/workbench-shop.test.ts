import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { useBallShopStore } from '../src/stores/ballShop'
import { useMainPanelStore } from '../src/stores/mainPanel'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { useZoneStore } from '../src/stores/zone'

describe('établi : « Aller en acheter »', () => {
  it('ouvre la boutique même quand elle est dans le village où l\'on est', async () => {
    setActivePinia(createPinia())
    const dex = useShlagedexStore()
    dex.highestLevel = 60
    const zone = useZoneStore()
    zone.setZone('village-caca-boudin')
    const panel = useMainPanelStore()
    panel.showWorkbench()
    expect(useBallShopStore().goToItemShop('attack-potion')).toBe(true)
    await nextTick()
    expect(zone.currentId).toBe('village-caca-boudin')
    expect(panel.current).toBe('shop')
  })
})
