import { daysAgo } from '~/utils/notifications'

/**
 * Formatters for the notification times: « 18:08 » today, « hier 22:13 » the
 * day before, « 12 déc. 09:30 » earlier. Day titles for the journal groups.
 */
export function useNotificationTime() {
  const { t, locale } = useI18n()

  function clock(at: number): string {
    return new Date(at).toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' })
  }

  /** Short time of a line. */
  function when(at: number, now = Date.now()): string {
    const days = daysAgo(at, now)
    if (days <= 0)
      return clock(at)
    if (days === 1) {
      return t('components.notification.Panel.yesterdayAt', {
        time: clock(at),
      })
    }
    const date = new Date(at).toLocaleDateString(locale.value, { day: 'numeric', month: 'short' })
    return `${date} ${clock(at)}`
  }

  /** Complete date, for a tooltip. */
  function full(at: number): string {
    return new Date(at).toLocaleString(locale.value, { dateStyle: 'full', timeStyle: 'short' })
  }

  /** Title of a day group. */
  function dayTitle(day: number, now = Date.now()): string {
    const days = daysAgo(day, now)
    if (days <= 0)
      return t('components.notification.Panel.today')
    if (days === 1)
      return t('components.notification.Panel.yesterday')
    return new Date(day).toLocaleDateString(locale.value, { weekday: 'long', day: 'numeric', month: 'long' })
  }

  return { when, full, dayTitle }
}
