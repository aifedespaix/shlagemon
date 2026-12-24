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
    id: 'marteau-piqueur',
    title: 'Marteau-piqueur',
    style: 'Dark tech',
    hue: 0,
    stars: 3,
  },
  {
    id: 'videur-sentimental',
    title: 'Videur sentimental',
    style: 'Deep tech',
    hue: 265,
    stars: 1,
  },
  {
    id: 'sueur-comptoir',
    title: 'Sueur de comptoir',
    style: 'Latin tech',
    hue: 55,
    stars: 2,
  },
  {
    id: 'dernier-metro',
    title: 'Dernier métro',
    style: 'Hypnotic tech',
    hue: 240,
    stars: 3,
  },
  {
    id: 'mousse-party',
    title: 'Mousse party',
    style: 'Piano house',
    hue: 340,
    stars: 2,
  },
  {
    id: 'tournee-generale',
    title: 'Tournée générale',
    style: 'Funky tech',
    hue: 40,
    stars: 2,
  },
  {
    id: 'gueule-de-bois',
    title: 'Gueule de bois',
    style: 'Melodic house',
    hue: 210,
    stars: 1,
  },
  {
    id: 'on-ferme',
    title: 'On ferme !',
    style: 'Peak time',
    hue: 5,
    stars: 3,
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
