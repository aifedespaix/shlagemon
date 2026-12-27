import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { useReleaseLostShlagemons } from '../src/composables/useReleaseLostShlagemons'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useCouchStore } from '../src/stores/couch'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { PERSISTED_STORE_KEYS } from '../src/utils/save-code'

describe('useReleaseLostShlagemons', () => {
  it('libère un Shlagémon occupé que plus rien ne retient', () => {
    setActivePinia(createPinia())
    const dex = useShlagedexStore()
    const lost = dex.createShlagemon(carapouffe)
    dex.setBusy(lost.id, true)

    useReleaseLostShlagemons()

    expect(lost.busy).toBe(false)
  })

  it('garde sur le canapé celui qui y regarde la télé', () => {
    setActivePinia(createPinia())
    const dex = useShlagedexStore()
    const mon = dex.createShlagemon(carapouffe)
    mon.lvl = 20
    useCouchStore().sit(mon.id, 1)

    useReleaseLostShlagemons()

    expect(mon.busy).toBe(true)
  })

  it('exporte les lieux qui retiennent un Shlagémon', () => {
    expect(PERSISTED_STORE_KEYS).toEqual(expect.arrayContaining([
      'couch',
      'dojo',
      'breeding',
      'laboratoryExpedition',
    ]))
  })
})
