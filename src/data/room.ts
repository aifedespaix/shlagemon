/** La chambre : ce qu'on y accroche se débloque avec le carnet de succès. */
export interface RoomChoice {
  id: string
  /** Nombre de succès débloqués demandé. */
  need: number
  /** Succès précis qui ouvre aussi ce choix. */
  achievement?: string
}

export const roomTitles: RoomChoice[] = [
  { id: 'nobody', need: 0 },
  { id: 'regular', need: 10 },
  { id: 'binman', need: 9999, achievement: 'series-poubelles' },
  { id: 'sleeper', need: 9999, achievement: 'series-dodo' },
  { id: 'gambler', need: 9999, achievement: 'series-flambeur' },
  { id: 'collector', need: 30 },
  { id: 'menace', need: 60 },
  { id: 'legend', need: 100 },
  { id: 'resistant', need: 9999, achievement: 'boss-final' },
]

export const roomFrames: (RoomChoice & { style: string })[] = [
  { id: 'none', need: 0, style: 'border-transparent' },
  { id: 'bronze', need: 10, style: 'border-amber-700' },
  { id: 'silver', need: 30, style: 'border-slate-400' },
  { id: 'gold', need: 60, style: 'border-yellow-400' },
  { id: 'toxic', need: 100, style: 'border-lime-400 border-dashed' },
  {
    id: 'royal',
    need: 9999,
    achievement: 'series-all',
    style: 'border-fuchsia-500 border-double',
  },
]

export const roomWalls: (RoomChoice & { style: string })[] = [
  { id: 'damp', need: 0, style: 'background:#cbd5c0' },
  { id: 'stripes', need: 15, style: 'background:repeating-linear-gradient(90deg,#f3d9a4 0 18px,#e9c67f 18px 36px)' },
  { id: 'dots', need: 45, style: 'background:radial-gradient(#fff 3px,transparent 4px) 0 0/28px 28px,#f9a8d4' },
  { id: 'night', need: 80, style: 'background:radial-gradient(#fde68a 1px,transparent 2px) 0 0/34px 34px,#1e1b4b' },
]

export const roomDecors: (RoomChoice & { icon: string })[] = [
  { id: 'pizza', need: 0, icon: 'i-game-icons:pizza-slice' },
  { id: 'plant', need: 5, icon: 'i-game-icons:cactus' },
  { id: 'poster', need: 20, icon: 'i-mdi:image-frame' },
  // Aucune boule à facettes dans les jeux d'icônes : dessinée en CSS (room/Scene.vue).
  { id: 'disco', need: 40, icon: 'room-disco' },
  { id: 'crown', need: 70, icon: 'i-game-icons:crown' },
  { id: 'toilet', need: 90, icon: 'i-mdi:toilet' },
]

export function isRoomChoiceOpen(choice: RoomChoice, unlocked: readonly { id: string }[]): boolean {
  return unlocked.length >= choice.need
    || (!!choice.achievement && unlocked.some(a => a.id === choice.achievement))
}
