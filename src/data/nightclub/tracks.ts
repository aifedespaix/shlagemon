import type { ClubLevel, ClubNote, ClubTrack } from '~/utils/rhythm'
import charts from './charts.json'

interface TrackData {
  bpm: number
  duration: number
  sections: [string, number][]
  charts: Record<ClubLevel, ClubNote[]>
}

/** Morceaux de la boîte : générés par `scripts/club-music`. Les titres sont des blagues du jeu, non traduites. */
const DEFS = [
  {
    id: 'caca-groove',
    title: 'Caca Groove',
    style: 'Tech house',
    hue: 150,
    stars: 2,
  },
  {
    id: 'slip-paillettes',
    title: 'Slip à paillettes',
    style: 'Disco tech',
    hue: 320,
    stars: 2,
  },
  {
    id: 'reflux-gastrique',
    title: 'Reflux gastrique',
    style: 'Acid tech',
    hue: 85,
    stars: 3,
  },
  {
    id: 'gueule-de-bois',
    title: 'Gueule de bois',
    style: 'Melodic house',
    hue: 210,
    stars: 1,
  },
  {
    id: 'vache-folle',
    title: 'Vache folle',
    style: 'Psytrance',
    hue: 130,
    stars: 3,
  },
  {
    id: 'marteau-pilon',
    title: 'Marteau-pilon',
    style: 'Hard techno',
    hue: 0,
    stars: 3,
  },
  {
    id: 'lever-du-jour',
    title: 'Lever du jour',
    style: 'Trance',
    hue: 195,
    stars: 2,
  },
  {
    id: 'bus-de-nuit',
    title: 'Bus de nuit',
    style: 'UK garage',
    hue: 250,
    stars: 2,
  },
  {
    id: 'slow-qui-colle',
    title: 'Le slow qui colle',
    style: 'Electro funk',
    hue: 320,
    stars: 1,
  },
  {
    id: 'troupeau',
    title: 'Le troupeau',
    style: 'Hardgroove',
    hue: 75,
    stars: 3,
  },
  {
    id: 'neon-sale',
    title: 'Néon sale',
    style: 'Synthwave',
    hue: 310,
    stars: 3,
  },
  {
    id: 'peage-de-nuit',
    title: 'Péage de nuit',
    style: 'Synthwave',
    hue: 275,
    stars: 2,
  },
  {
    id: 'boule-77',
    title: 'Fièvre du mardi soir',
    style: 'Disco 70',
    hue: 45,
    stars: 2,
  },
  {
    id: 'cave-a-vin',
    title: 'Cave à vin',
    style: 'Deep house',
    hue: 260,
    stars: 1,
  },
  {
    id: 'robot-du-dimanche',
    title: 'Robot du dimanche',
    style: 'French touch',
    hue: 20,
    stars: 2,
  },
  {
    id: 'evier-bouche',
    title: 'Évier bouché',
    style: 'Acid cassée',
    hue: 90,
    stars: 3,
  },
  {
    id: 'bouillie-808',
    title: 'Bouillie 808',
    style: 'Trap',
    hue: 285,
    stars: 2,
  },
  {
    id: 'frigo-vide',
    title: 'Frigo vide',
    style: 'Trap',
    hue: 210,
    stars: 3,
  },
  {
    id: 'banc-public',
    title: 'Banc public',
    style: 'Boom bap',
    hue: 30,
    stars: 1,
  },
  {
    id: 'chute-libre',
    title: 'Chute libre',
    style: 'Drum and bass',
    hue: 190,
    stars: 3,
  },
] as const

const data = charts as unknown as Record<string, TrackData>

export const clubTracks: readonly ClubTrack[] = DEFS.map(def => ({
  ...def,
  url: `/audio/musics/club/${def.id}.ogg`,
  ...data[def.id],
}))

export function getClubTrack(id: string): ClubTrack {
  return clubTracks.find(t => t.id === id) ?? clubTracks[0]
}
