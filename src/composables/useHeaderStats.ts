import type { HeaderStatId } from '~/stores/headerStats'
import { allShlagemons } from '~/data/shlagemons'
import { HEADER_STAT_IDS } from '~/stores/headerStats'
import { formatCompact, formatExact } from '~/utils/formatCompact'
import { hasShiny } from '~/utils/shiny'

export interface HeaderStat {
  id: HeaderStatId
  group: 'money' | 'progress'
  /** Valeur abrégée affichée dans la barre. */
  short: string
  /** Valeur complète, pour la bulle et « Ta partie ». */
  exact: string
  /** Une valeur encore inconnue du joueur n'est ni proposée ni affichée. */
  available: boolean
  negative?: boolean
}

/**
 * Catalogue des valeurs de la barre du haut et favoris affichables.
 */
export function useHeaderStats() {
  const game = useGameStore()
  const casino = useCasinoStore()
  const dex = useShlagedexStore()
  const anomaly = useAnomalyStore()
  const prefs = useHeaderStatsStore()
  const { locale } = useI18n()

  function amount(id: HeaderStatId, group: HeaderStat['group'], value: number, available = true): HeaderStat {
    return {
      id,
      group,
      available,
      short: formatCompact(value, locale.value),
      exact: formatExact(value, locale.value),
    }
  }

  const stats = computed<Record<HeaderStatId, HeaderStat>>(() => {
    const bonus = Math.round(dex.bonusPercent)
    const sign = bonus < 0
      ? ''
      : '+'
    const species = `${dex.shlagemons.length}/${allShlagemons.length}`
    const shinies = dex.shlagemons.filter(hasShiny).length
    return {
      dol: amount('dol', 'money', game.shlagidolar),
      dia: amount('dia', 'money', game.shlagidiamond),
      pur: amount('pur', 'money', game.shlagpur, game.shlagpur > 0 || anomaly.active),
      chips: amount('chips', 'money', casino.chips, casino.chips > 0),
      level: {
        id: 'level',
        group: 'progress',
        available: true,
        short: formatExact(dex.averageLevel, locale.value, 1),
        exact: formatExact(dex.averageLevel, locale.value, 1),
      },
      bonus: {
        id: 'bonus',
        group: 'progress',
        available: true,
        short: `${sign}${formatCompact(bonus, locale.value)}%`,
        exact: `${sign}${formatExact(dex.bonusPercent, locale.value, 1)} %`,
        negative: bonus < 0,
      },
      dex: {
        id: 'dex',
        group: 'progress',
        available: true,
        short: species,
        exact: species,
      },
      shiny: amount('shiny', 'progress', shinies, shinies > 0),
    }
  })

  const available = computed(() => HEADER_STAT_IDS.map(id => stats.value[id]).filter(s => s.available))
  const favorites = computed(() => prefs.favorites.map(id => stats.value[id]).filter(s => s?.available))

  return { stats, available, favorites }
}
