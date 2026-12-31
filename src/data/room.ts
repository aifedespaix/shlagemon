/** La chambre : ce qu'on y accroche se débloque avec le carnet de succès. */
export interface RoomChoice {
  id: string
  /** Nombre de succès débloqués demandé. */
  need: number
  /** Succès précis qui ouvre aussi ce choix. */
  achievement?: string
  /** Cosmétique des boîtes qui l'ouvre (les succès n'y peuvent rien). */
  cosmetic?: string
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
  {
    id: 'neon',
    need: 9999,
    cosmetic: 'frame-neon',
    style: 'border-cyan-400 shadow-[0_0_10px_#22d3ee,inset_0_0_8px_#22d3ee]',
  },
]

/** Le même cadre, dessiné autour de la plaque dans la chambre. */
export const roomFrameColors: Record<string, string> = {
  none: 'transparent',
  bronze: '#b45309',
  silver: '#94a3b8',
  gold: '#facc15',
  toxic: '#84cc16',
  royal: '#d946ef',
  neon: '#22d3ee',
}

export const roomWalls: (RoomChoice & { style: string })[] = [
  { id: 'damp', need: 0, style: 'background:#cbd5c0' },
  { id: 'stripes', need: 15, style: 'background:repeating-linear-gradient(90deg,#f3d9a4 0 18px,#e9c67f 18px 36px)' },
  { id: 'dots', need: 45, style: 'background:radial-gradient(#fff 3px,transparent 4px) 0 0/28px 28px,#f9a8d4' },
  { id: 'night', need: 80, style: 'background:radial-gradient(#fde68a 1px,transparent 2px) 0 0/34px 34px,#1e1b4b' },
  {
    id: 'lingots',
    need: 9999,
    cosmetic: 'wall-lingots',
    style: 'background:repeating-linear-gradient(0deg,transparent 0 33px,#d9a441 33px 35px),repeating-linear-gradient(90deg,#fde68a 0 58px,#d9a441 58px 60px,#fcd873 60px 118px,#d9a441 118px 120px)',
  },
]

export const roomDecors: (RoomChoice & { icon: string })[] = [
  { id: 'pizza', need: 0, icon: 'i-game-icons:pizza-slice' },
  { id: 'plant', need: 5, icon: 'i-game-icons:cactus' },
  { id: 'poster', need: 20, icon: 'i-mdi:image-frame' },
  // Aucune boule à facettes dans les jeux d'icônes : dessinée en CSS (room/Scene.vue).
  { id: 'disco', need: 40, icon: 'room-disco' },
  { id: 'crown', need: 70, icon: 'i-game-icons:crown' },
  { id: 'toilet', need: 90, icon: 'i-mdi:toilet' },
  {
    id: 'lavalamp',
    need: 9999,
    cosmetic: 'decor-lavalamp',
    icon: 'i-mdi:lava-lamp',
  },
  {
    id: 'slot',
    need: 9999,
    cosmetic: 'decor-slot',
    icon: 'i-mdi:slot-machine',
  },
  {
    id: 'jacuzzi',
    need: 9999,
    cosmetic: 'decor-jacuzzi',
    icon: 'i-mdi:hot-tub',
  },
]

export function isRoomChoiceOpen(choice: RoomChoice, unlocked: readonly { id: string }[], owned: Readonly<Record<string, true>> = {}): boolean {
  if (choice.cosmetic)
    return !!owned[choice.cosmetic]
  return unlocked.length >= choice.need
    || (!!choice.achievement && unlocked.some(a => a.id === choice.achievement))
}
