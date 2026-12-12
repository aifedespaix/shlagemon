import type { UserModule } from '~/types'
import { hideTooltip, setTooltipRuntime, tooltipDirective } from '~/utils/tooltip'
import { installTooltipHost } from '~/utils/tooltipHost'

export const install: UserModule = ({ app, isClient }) => {
  // La directive est toujours enregistrée : en SSR elle ne rend rien (getSSRProps).
  app.directive('tooltip', tooltipDirective)
  if (!isClient)
    return

  // Conteneur des infobulles, déplacé dans la modale ouverte (top layer).
  installTooltipHost()

  const accessibility = useAccessibilityStore()
  const ui = useUIStore()
  setTooltipRuntime({
    autoHide: () => accessibility.autoHideTooltips,
    isMobile: () => ui.isMobile,
  })
  // Un changement de réglage ne doit pas laisser une bulle orpheline.
  watch(() => accessibility.autoHideTooltips, hideTooltip)
}
