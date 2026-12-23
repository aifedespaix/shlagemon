export const isDark = useDark()
export const toggleDark = useToggle(isDark)
export const preferredDark = usePreferredDark()

/** Vrai pendant que le Professeur montre où changer de thème (menu « ⋯ » de l'en-tête). */
export const themeHint = ref(false)

/** Fige le thème choisi : il ne suit plus le réglage de l'appareil. */
export function setTheme(dark: boolean) {
  useColorMode().store.value = dark ? 'dark' : 'light'
}
