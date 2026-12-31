import type { RouteComponent, RouteRecordRaw } from 'vue-router'
import type { LocalizedRouteName } from './localizedRoutes'
import { setupLayouts } from 'virtual:generated-layouts'
import { createMemoryHistory, createRouter, createWebHistory } from 'vue-router'
import { availableLocales } from '~/constants/locales'
import { localizedRoutes } from './localizedRoutes'

const isSSR = import.meta.env.SSR

// Lazy-loaded page of each localized route.
const pages: Record<LocalizedRouteName, () => Promise<RouteComponent>> = {
  'home': () => import('~/pages/home.vue'),
  'play': () => import('~/pages/index.vue'),
  'shlagedex': () => import('~/pages/shlagedex.vue'),
  'privacy-policy': () => import('~/pages/privacy-policy.vue'),
  'save-import': () => import('~/pages/save/ImportPage.vue'),
}

export function buildLocalizedRoutes(): RouteRecordRaw[] {
  const records: RouteRecordRaw[] = []

  for (const locale of availableLocales) {
    for (const route of localizedRoutes) {
      const path = route.paths[locale]
      if (!path)
        continue
      const record: RouteRecordRaw = {
        path,
        name: `${locale}-${route.name}`,
        component: pages[route.name],
        meta: {
          locale,
          i18nKey: route.i18nKey,
          layout: route.layout,
        },
      }
      records.push(record)
    }
  }

  return setupLayouts(records)
}

export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'root',
    component: isSSR
      ? () => import('~/pages/home.vue') // SSG/SSR : contenu réel de l'accueil
      : () => import('~/pages/root.vue'), // Client only : redirection pour i18n paths
  },
  {
    path: '/save/import',
    name: 'save-import-root',
    component: isSSR
      ? () => import('~/pages/save/ImportPage.vue')
      : () => import('~/pages/save/ImportRoot.vue'),
    meta: { layout: 'empty' },
  },
  ...buildLocalizedRoutes(),
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('~/pages/404.vue'),
    meta: { is404: true },
  },

]

export const router = createRouter({
  history: import.meta.env.SSR
    ? createMemoryHistory(import.meta.env.BASE_URL)
    : createWebHistory(import.meta.env.BASE_URL),
  routes,
})

export default router
