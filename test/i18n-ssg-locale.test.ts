import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { i18n, install as installI18n, loadLanguageAsync } from '../src/modules/i18n'
import { useLocaleStore } from '../src/stores/locale'

describe('i18n ssg locale', () => {
  it('derives locale from route path during generation', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    installI18n({
      app: {
        use: () => {},
      } as any,
      isClient: false,
      routePath: '/fr/about',
    } as any)

    expect(useLocaleStore().locale).toBe('fr')
    await loadLanguageAsync(useLocaleStore().locale)
    expect(i18n.global.locale.value).toBe('fr')
  })

  it('falls back gracefully when no route is provided', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    expect(() =>
      installI18n({
        app: {
          use: () => {},
        } as any,
        isClient: false,
      } as any),
    ).not.toThrow()
  })
})
