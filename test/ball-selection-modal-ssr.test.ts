import { createPinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { createI18n } from 'vue-i18n'
import { renderToString } from 'vue/server-renderer'

/** La modale de ball doit se rendre côté serveur sans accéder à window/document. */
describe('ball selection modal ssr', () => {
  it('se rend sans DOM global', async () => {
    const { default: BallSelectionModal } = await import('../src/components/ball/SelectionModal.vue')
    const app = createSSRApp({
      render: () => h(BallSelectionModal),
    })
    app.use(createPinia())
    app.use(createI18n({
      legacy: false,
      locale: 'fr',
      missingWarn: false,
      fallbackWarn: false,
      messages: { fr: {} },
    }))
    const forbidden = new Proxy({}, {
      get() {
        throw new ReferenceError('DOM accessed during SSR')
      },
    })
    vi.stubGlobal('window', undefined)
    vi.stubGlobal('document', forbidden)
    try {
      await expect(renderToString(app)).resolves.toBeTypeOf('string')
    }
    finally {
      vi.unstubAllGlobals()
    }
  })
})
