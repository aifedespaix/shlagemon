interface ImportMetaEnv {
  readonly VITE_DEV_TOOLS: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** Date ISO du build, injectée par Vite. */
declare const __BUILD_TIME__: string
