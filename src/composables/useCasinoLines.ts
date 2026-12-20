import type { LineScope } from '~/utils/casino/lines'
import { lineKey, pickLineIndex } from '~/utils/casino/lines'

/** Tire une réplique d'adversaire du casino dans la langue courante. */
export function useCasinoLines() {
  const { t } = useI18n()
  function say(id: string, scope: LineScope, kind: string): string {
    return t(lineKey(id, scope, kind, pickLineIndex(id, scope, kind)))
  }
  return { say }
}
