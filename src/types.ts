import type { ViteSSGContext } from 'vite-ssg'

export type UserModule = (ctx: ViteSSGContext) => void | Promise<void>

export * from './type'
export type { I18nKey } from './type'
