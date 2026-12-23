import type { UserModule } from './types'

import { ViteSSG } from 'vite-ssg'
import App from './App.vue'
import { routes } from './router'

import '@unocss/reset/tailwind.css'
import './styles/main.css'
import './styles/app-loader.css'
import './styles/ui-range.css'
import './styles/battle.css'
import './styles/lootbox.css'
import './styles/achievements.css'
import './styles/ultra-shiny.css'
import 'uno.css'

// https://github.com/antfu/vite-ssg
export const createApp = ViteSSG(
  App,
  {
    routes,
    base: import.meta.env.BASE_URL,
  },
  async (ctx) => {
    // install all modules under `modules/`, one after the other: the locale must be
    // loaded before the next ones wake the stores, or their notifications are saved
    // as raw translation keys.
    for (const m of Object.values(import.meta.glob<{ install: UserModule }>('./modules/*.ts', { eager: true })))
      await m.install?.(ctx)
    // ctx.app.use(Previewer)
  },
)
