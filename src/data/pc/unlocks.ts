import type { BarVillageId } from '~/data/bar/bars'

/**
 * Applications du PC qui n'arrivent qu'avec un village. Shlagmail, la
 * Shlagipédia, les dossiers, la corbeille et le jeu du village sont là dès le
 * premier. Le compte est le même sur tous les PC : une application ouverte
 * reste ouverte partout.
 */
export const PC_APP_VILLAGE = {
  messenger: 'village-boule',
  touitere: 'village-paume',
  notepad: 'village-paume',
  etron: 'village-paume',
  shlinder: 'village-caca-boudin',
  player: 'village-caca-boudin',
  antivirus: 'village-cassos-land',
  paint: 'village-clitoland',
} as const satisfies Record<string, BarVillageId>

export type PcLockedApp = keyof typeof PC_APP_VILLAGE

export const PC_LOCKED_APPS = Object.keys(PC_APP_VILLAGE) as PcLockedApp[]

/** Compteurs de quêtes qui demandent une application : la quête attend qu'elle arrive. */
export const PC_APP_OF_STAT: Partial<Record<string, PcLockedApp>> = {
  reply: 'messenger',
  like: 'touitere',
  note: 'notepad',
  etrc: 'etron',
  etrcwin: 'etron',
  etrcloss: 'etron',
  shlinder: 'shlinder',
  listen: 'player',
  playlist: 'player',
  playlistcover: 'player',
  splotsearch: 'player',
  splotsub: 'player',
  splotquit: 'player',
  draw: 'paint',
}

export function isLockedApp(id: string): id is PcLockedApp {
  return id in PC_APP_VILLAGE
}
