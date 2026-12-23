import type { EtronSignal } from '~/utils/etronTriggers'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { nearestTravelAction } from '~/utils/notificationActions'

/**
 * Tells the Étron Coin market about an action of the player. When it moves
 * the price, a small toast says so, because a player who does not know why
 * the price moved cannot learn from it. Never throws: the market must not
 * break the game.
 */
export function notifyEtron(signal: EtronSignal): void {
  if (typeof window === 'undefined')
    return
  try {
    const event = useEtronStore().notify(signal)
    // Tant que l'appli n'est pas arrivée, le cours bouge sans le dire.
    if (!event || !usePcAppsStore().isOpen('etron'))
      return
    const { t } = i18n.global
    toast.info(t('components.pc.etron.Events.toast', {
      arrow: event.sign > 0
        ? '▲'
        : '▼',
      news: translateEtron(event.key, event.params),
    }), {
      category: 'market',
      level: 1,
      action: nearestTravelAction('bar'),
    })
  }
  catch {
    // The market is a side show.
  }
}

/** A market text, whose params may themselves be i18n keys. */
export function translateEtron(key: string, params?: Readonly<Record<string, string | number>>): string {
  const { t, te } = i18n.global
  const resolved: Record<string, string | number> = {}
  for (const [name, value] of Object.entries(params ?? {})) {
    resolved[name] = typeof value === 'string' && te(value)
      ? t(value)
      : value
  }
  return t(key, resolved)
}
