import { musicTracks } from './musicCatalog'

/**
 * Illustration of each music of the Splotireichy player, taken from the art of
 * the game: the character for a theme, the zone for a fight music, the village
 * seen from the sky, and so on. Kept apart from the catalog, which the audio
 * store loads.
 */
export interface MusicArt {
  readonly src: string
  /**
   * How the picture fills its square: `portrait` is a standing character (we
   * keep the head), `icon` a cut-out drawing, `scene` a full picture, `pixel`
   * a Paint drawing.
   */
  readonly fit: 'portrait' | 'icon' | 'scene' | 'pixel'
  /** Hue of the background behind the picture. */
  readonly hue: number
  /** Rotation of the colours of the picture, in degrees (one per arena). */
  readonly tint?: number
}

const icon = (src: string, hue: number, tint?: number): MusicArt => ({ src, fit: 'icon', hue, tint })
const portrait = (id: string, hue: number): MusicArt => ({ src: `/characters/${id}/${id}-w512.webp`, fit: 'portrait', hue })
const zoneIcon = (id: string, hue: number) => icon(`/map/main/icons/${id}-w512.webp`, hue)
const villageIcon = (id: string, hue: number) => icon(`/icons/village/${id}-w512.webp`, hue)
const monster = (id: string, hue: number) => icon(`/shlagemons/${id}/${id}-w512.webp`, hue)
const arena = (hue: number, tint: number) => icon('/icons/village/arena-w512.webp', hue, tint)

const SPECIAL: Record<string, MusicArt> = {
  'arenas/arena20': arena(130, 280),
  'arenas/arena40': arena(215, 0),
  'arenas/arena60': arena(275, 60),
  'arenas/arena80': arena(25, 180),
  'arenas/arena99': arena(350, 140),
  'arenas/preparation': arena(175, 320),
  'appeaux/palombiere': villageIcon('palombiere', 80),
  'appeaux/duel': portrait('eric-zemmerde', 0),
  // No portrait of aife in the game: the game logo stands in.
  'character/aife': icon('/logo.webp', 320),
  'character/au-veau-couche': portrait('ondejeune', 230),
  'dojo': monster('macho', 15),
  'shop': villageIcon('shop', 195),
  'poulailler': villageIcon('poulailler', 40),
  'breeding': monster('nidononbinaire-f', 330),
  'games/mini-game': villageIcon('minigame', 160),
  'games/douane-guichet': villageIcon('minigame', 40),
  'games/douane-soupcon': villageIcon('minigame', 300),
  'laboratory/space': icon('/icons/badges/space-w512.webp', 250),
  'laboratory/battle': monster('psykonaute', 290),
  'anomaly/tragedie': monster('fantomanus', 280),
  'anomaly/fanfare': monster('pikachiant', 50),
  'anomaly/merdant': portrait('prof-merdant', 285),
  'villages/village-f': zoneIcon('village-hyper', 0),
  'home/techno-kekette': zoneIcon('plaine-kekette', 285),
  'home/street-slip': zoneIcon('chemin-du-slip', 200),
  'home/post-punk-slip': zoneIcon('chemin-du-slip', 350),
  'home/synthwave-nawak': zoneIcon('route-du-nawak', 315),
  'home/eurodance-camping': zoneIcon('paturage-crado', 45),
  'festival/sono-balcon': zoneIcon('plaine-kekette', 45),
  'club/caca-groove': portrait('bouba', 150),
  'club/slip-paillettes': portrait('monique-cerisier', 320),
  'club/reflux-gastrique': portrait('androu-tarte', 85),
  'club/gueule-de-bois': portrait('elizabeth-homeless', 210),
  'club/vache-folle': portrait('charles-manoir', 130),
  'club/marteau-pilon': portrait('etron-muscle', 0),
  'club/lever-du-jour': portrait('magalie-bredouille', 195),
  'club/bus-de-nuit': portrait('caillou', 250),
  'club/slow-qui-colle': portrait('monique-cerisier', 320),
  'club/troupeau': portrait('picassos', 75),
  'club/neon-sale': portrait('androu-tarte', 310),
  'club/peage-de-nuit': portrait('vladimir-putain', 275),
  'club/boule-77': portrait('bernard-tapi-vert', 45),
  'club/cave-a-vin': portrait('gerard-despoivrieu', 260),
  'club/robot-du-dimanche': portrait('siphanus', 20),
  'club/evier-bouche': portrait('jk-ralwing', 90),
  'club/bouillie-808': portrait('bouba', 285),
  'club/frigo-vide': portrait('elizabeth-homeless', 210),
  'club/banc-public': portrait('glandhi', 30),
  'club/chute-libre': portrait('sachatte', 190),
}

function hueOf(seed: string): number {
  let h = 0
  for (const ch of seed)
    h = (h * 31 + ch.charCodeAt(0)) % 360
  return h
}

function artFor(id: string): MusicArt | undefined {
  if (SPECIAL[id])
    return SPECIAL[id]
  const [folder, name] = id.split('/')
  if (folder === 'character')
    return portrait(name, hueOf(name))
  if (folder === 'battle')
    return zoneIcon(name, hueOf(name))
  if (folder === 'villages') {
    return {
      src: `/map/${name}/tiles/0/0/0.webp`,
      fit: 'scene',
      hue: hueOf(name),
    }
  }
  return undefined
}

const arts = new Map(musicTracks.map(t => [
  t.id,
  artFor(t.id),
]))

export function getMusicArt(id: string): MusicArt | undefined {
  return arts.get(id)
}

/** Distinct illustrations of a list of musics, in order. */
export function getMusicArts(ids: readonly string[]): MusicArt[] {
  const seen = new Map<string, MusicArt>()
  for (const id of ids) {
    const art = getMusicArt(id)
    if (art)
      seen.set(`${art.src}|${art.tint ?? 0}|${art.hue}`, art)
  }
  return [
    ...seen.values(),
  ]
}
