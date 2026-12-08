import { sameDay } from '~/utils/pcChat'

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Time labels of the PC's chats and mails, in the player's language:
 * "14:02", "Aujourd'hui", "Hier", "lundi 7 décembre".
 */
export function useChatTime() {
  const { t, locale } = useI18n()

  /** Hour and minutes of a time. */
  function time(at: number): string {
    return new Intl.DateTimeFormat(locale.value, { hour: '2-digit', minute: '2-digit' }).format(at)
  }

  /** Day of a time, relative to today when close. */
  function day(at: number, now = Date.now()): string {
    if (sameDay(at, now))
      return t('composables.useChatTime.today')
    if (sameDay(at, now - DAY_MS))
      return t('composables.useChatTime.yesterday')
    const sameYear = new Date(at).getFullYear() === new Date(now).getFullYear()
    return new Intl.DateTimeFormat(locale.value, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      ...(sameYear
        ? {}
        : { year: 'numeric' }),
    }).format(at)
  }

  /** Short label for lists: the hour today, else the date. */
  function short(at: number, now = Date.now()): string {
    if (sameDay(at, now))
      return time(at)
    if (sameDay(at, now - DAY_MS))
      return t('composables.useChatTime.yesterday')
    return new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short' }).format(at)
  }

  return { time, day, short }
}
