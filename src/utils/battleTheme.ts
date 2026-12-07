/** Palette d'un décor de combat : ciel, horizon et sol (dégradé vertical). */
export interface ZoneTheme {
  readonly id: ZoneThemeId
  readonly top: string
  readonly mid: string
  readonly bottom: string
  /** Décor sombre : on assombrit moins le mode nuit et on éclaircit les pastilles posées dessus. */
  readonly dark: boolean
}

export type ZoneThemeId
  = | 'plaine'
    | 'bois'
    | 'marais'
    | 'lac'
    | 'mont'
    | 'canyon'
    | 'route'
    | 'forteresse'
    | 'grotte'
    | 'catacombes'
    | 'cratere'
    | 'village'

const THEMES: Record<ZoneThemeId, Omit<ZoneTheme, 'id'>> = {
  plaine: {
    top: '#bae6fd',
    mid: '#dcfce7',
    bottom: '#86efac',
    dark: false,
  },
  bois: {
    top: '#a7d7c5',
    mid: '#bbf7d0',
    bottom: '#4ade80',
    dark: false,
  },
  marais: {
    top: '#cbd5b0',
    mid: '#d9e4a8',
    bottom: '#8aa24a',
    dark: false,
  },
  lac: {
    top: '#bfdbfe',
    mid: '#a5d8ff',
    bottom: '#38bdf8',
    dark: false,
  },
  mont: {
    top: '#c7d2fe',
    mid: '#e0e7ff',
    bottom: '#a8a29e',
    dark: false,
  },
  canyon: {
    top: '#fed7aa',
    mid: '#fdba74',
    bottom: '#e07b39',
    dark: false,
  },
  route: {
    top: '#e0f2fe',
    mid: '#f1f5f9',
    bottom: '#cbd5e1',
    dark: false,
  },
  forteresse: {
    top: '#94a3b8',
    mid: '#cbd5e1',
    bottom: '#64748b',
    dark: true,
  },
  grotte: {
    top: '#334155',
    mid: '#475569',
    bottom: '#1e293b',
    dark: true,
  },
  catacombes: {
    top: '#1e1b3a',
    mid: '#2d2a4f',
    bottom: '#3b3862',
    dark: true,
  },
  cratere: {
    top: '#7f1d1d',
    mid: '#c2410c',
    bottom: '#f59e0b',
    dark: true,
  },
  village: {
    top: '#fde68a',
    mid: '#fef3c7',
    bottom: '#fbbf24',
    dark: false,
  },
}

const ZONE_THEME: Record<string, ZoneThemeId> = {
  'plaine-kekette': 'plaine',
  'bois-de-bouffon': 'bois',
  'chemin-du-slip': 'plaine',
  'ravin-fesse-molle': 'canyon',
  'precipice-nanard': 'mont',
  'marais-moudugenou': 'marais',
  'forteresse-petmoalfiak': 'forteresse',
  'route-du-nawak': 'route',
  'mont-dracatombe': 'mont',
  'catacombes-merdifientes': 'catacombes',
  'route-aguicheuse': 'route',
  'vallee-des-chieurs': 'bois',
  'trou-du-bide': 'grotte',
  'lac-aux-relous': 'lac',
  'zone-giga-zob': 'grotte',
  'route-so-dom': 'route',
  'mont-kouillasse': 'mont',
  'paturage-crado': 'marais',
  'canyon-a-la-derp': 'canyon',
  'cratere-des-legends': 'cratere',
}

/** Décor associé à une zone (les villages et zones inconnues ont un décor par défaut). */
export function getZoneTheme(zoneId?: string): ZoneTheme {
  const id: ZoneThemeId = (zoneId && ZONE_THEME[zoneId])
    || (zoneId?.startsWith('village') || zoneId === 'laboratory'
      ? 'village'
      : 'plaine')
  return { id, ...THEMES[id] }
}
