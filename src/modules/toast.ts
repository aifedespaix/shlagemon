import type { NotificationAction, NotificationCategory, NotificationLevel } from '~/type/notification'
import { useNotificationsStore } from '~/stores/notifications'

/**
 * Notification entry point of the game.
 *
 * `toast(message)` and `toast.success|info|warning|error(message)` write to the
 * notification journal (see {@link useNotificationsStore}); the pop-up is only
 * the way the journal announces a line while its panel is out of sight.
 * Without options a message is a "system" line, importance from its type.
 */
export interface ToastOptions {
  category?: NotificationCategory
  /** 0 = trace only, 1 = useful to know, 2 = something to do. */
  level?: NotificationLevel
  action?: NotificationAction
  /** Pops up even at level 0: feedback of a button the player has just pressed. */
  pop?: boolean
  /** Legacy option kept so existing calls compile; the id is not used. */
  toastId?: string
}

type Kind = 'default' | 'success' | 'info' | 'warning' | 'error'

const DEFAULT_LEVEL: Record<Kind, NotificationLevel> = {
  default: 0,
  info: 0,
  success: 1,
  warning: 1,
  error: 2,
}

function send(kind: Kind, message: string, options: ToastOptions = {}): void {
  useNotificationsStore().push({
    category: options.category ?? 'system',
    level: options.level ?? DEFAULT_LEVEL[kind],
    text: message,
    action: options.action,
    pop: options.pop,
    achievement: kind === 'success',
  })
}

interface ToastApi {
  (message: string, options?: ToastOptions): void
  success: (message: string, options?: ToastOptions) => void
  info: (message: string, options?: ToastOptions) => void
  warning: (message: string, options?: ToastOptions) => void
  /** Alias of `warning`. */
  warn: (message: string, options?: ToastOptions) => void
  error: (message: string, options?: ToastOptions) => void
}

export const toast: ToastApi = Object.assign(
  (message: string, options?: ToastOptions) => send('default', message, options),
  {
    success: (message: string, options?: ToastOptions) => send('success', message, options),
    info: (message: string, options?: ToastOptions) => send('info', message, options),
    warning: (message: string, options?: ToastOptions) => send('warning', message, options),
    warn: (message: string, options?: ToastOptions) => send('warning', message, options),
    error: (message: string, options?: ToastOptions) => send('error', message, options),
  },
)
