interface ImportMetaEnv {
  readonly VITE_DEV_TOOLS: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Date ISO du build, injectée par Vite. */
declare const __BUILD_TIME__: string
/** Vrai dans le build embarqué dans l'APK Android. */
declare const __NATIVE_APP__: boolean
/** Numéro de l'APK (0 hors APK publiée). */
declare const __APK_VERSION__: number
