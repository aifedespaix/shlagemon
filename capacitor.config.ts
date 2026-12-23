import type { CapacitorConfig } from '@capacitor/cli'

/** Application Android (APK hors Play Store) : voir `docs/apk-android.md`. */
const config: CapacitorConfig = {
  appId: 'io.aife.shlagemon',
  appName: 'Shlagémon',
  webDir: 'dist',
  backgroundColor: '#121212',
  android: {
    // `android/` à la racine est déjà utilisé (archives) et ignoré par git.
    path: 'native/android',
  },
  plugins: {
    // Icônes claires sur le fond sombre des barres système.
    SystemBars: { style: 'DARK' },
  },
}

export default config
