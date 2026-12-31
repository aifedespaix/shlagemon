import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import MobileMenu from '../src/components/layout/MobileMenu.vue'
import UiBadge from '../src/components/ui/Badge.vue'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useDialogStore } from '../src/stores/dialog'
import { useMainPanelStore } from '../src/stores/mainPanel'
import { useMobileTabStore } from '../src/stores/mobileTab'
import { useNotificationsStore } from '../src/stores/notifications'
import { useShlagedexStore } from '../src/stores/shlagedex'

vi.mock('vue-i18n', async importOriginal => ({
  ...await importOriginal<typeof import('vue-i18n')>(),
  useI18n: () => ({
    t: (k: string) => k,
  }),
}))

describe('mobile menu badge', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('clears the count and opens the panel, without closing it again', async () => {
    const notifications = useNotificationsStore()
    const mobile = useMobileTabStore()
    notifications.push({ text: 'x', category: 'system', level: 0 })
    const wrapper = mount(MobileMenu, {
      global: {
        components: { UiBadge },
      },
    })
    const button = () => wrapper.get('button[aria-label="components.layout.MobileMenu.notifications"]')

    await button().get('[role="status"]').trigger('click')
    expect(notifications.unreadCount).toBe(0)
    expect(mobile.current).toBe('notifications')

    notifications.push({ text: 'y', category: 'system', level: 0 })
    await wrapper.vm.$nextTick()
    await button().find('[role="status"]').trigger('click')
    expect(mobile.current).toBe('notifications')
  })

  it('keeps the quests open in the arena', async () => {
    const mobile = useMobileTabStore()
    useMainPanelStore().current = 'arena'
    useShlagedexStore().createShlagemon(carapouffe)
    // Un dialogue d'histoire en attente ferme la barre : hors sujet ici.
    const dialog = useDialogStore()
    dialog.dialogs.forEach(d => dialog.markDone(d.id))
    const wrapper = mount(MobileMenu, {
      global: {
        components: { UiBadge },
      },
    })

    await wrapper.get('button[aria-label="components.layout.MobileMenu.achievements"]').trigger('click')
    expect(mobile.current).toBe('achievements')
  })
})
