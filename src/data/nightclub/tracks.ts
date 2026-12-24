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
    id: 'quatre-heures',
    title: '4 h du mat’',
    style: 'Minimal tech',
    hue: 215,
    stars: 1,
  },
  {
    id: 'derniere-boule',
    title: 'La dernière boule',
    style: 'Organ tech',
    hue: 35,
    stars: 3,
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
    id: 'kebab-5h',
    title: 'Kebab de 5 h',
    style: 'Tech house',
    hue: 25,
    stars: 2,
  },
  {
    id: 'videur-sentimental',
    title: 'Videur sentimental',
    style: 'Deep tech',
    hue: 265,
    stars: 1,
  },
  {
    id: 'parking-b',
    title: 'Parking B',
    style: 'Bass house',
    hue: 185,
    stars: 3,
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
    id: 'toilettes-bouchees',
    title: 'Toilettes bouchées',
    style: 'Jackin\' house',
    hue: 95,
    stars: 3,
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
    id: 'slip-mouille',
    title: 'Slip mouillé',
    style: 'Tribal tech',
    hue: 160,
    stars: 3,
  },
  {
    id: 'on-ferme',
    title: 'On ferme !',
    style: 'Peak time',
    hue: 5,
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
