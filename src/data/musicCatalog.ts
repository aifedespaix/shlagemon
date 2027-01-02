/**
 * Every music of the game, sorted into the invented artists and albums of the
 * Splotireichy player (the music app of the cybercafé PCs).
 *
 * Names are the game's own jokes and are not translated. A track is listed by
 * its path under `public/audio/musics/`, without extension (`character/bouba`).
 * `spec/musicCatalog.spec.ts` keeps this list honest: every .ogg is in it, and
 * no artist or album holds a single track.
 *
 * Unlocking (`unlock`): a track is unlocked once it has been played, or as
 * soon as the player has discovered its source:
 * - `zone`: the zone or village is reached (its minimum level is);
 * - `king`: the zone king can be fought, or was beaten;
 * - `contact`: the character is a Shlag Messenger contact;
 * - `always`: met at the cybercafé from the start;
 * - `anomaly`: the anomaly has struck. Until then the artist is not even
 *   listed, so nothing gives the late game away;
 * - a number: the player's highest wild level reached it (arenas, and the
 *   unreachable village F at the end of the game);
 * - none: only the game playing it unlocks it.
 */

export type MusicUnlock = 'zone' | 'king' | 'contact' | 'always' | 'anomaly' | number

export interface MusicTrack {
  /** Path under `public/audio/musics/`, without `.ogg`. */
  readonly id: string
  readonly title: string
  readonly url: string
  readonly artist: string
  readonly album: string
  readonly unlock?: MusicUnlock
}

export interface MusicAlbum {
  readonly id: string
  readonly name: string
  readonly artist: string
  readonly tracks: readonly string[]
}

export interface MusicArtist {
  readonly id: string
  readonly name: string
  readonly albums: readonly string[]
  /** Hidden until one of its musics is unlocked. */
  readonly secret: boolean
}

const files = import.meta.glob('../../public/audio/musics/**/*.ogg', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

/** Every music file, by id (path under `musics/`, no extension). */
export const musicFiles: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [
    path.split('/audio/musics/')[1].replace('.ogg', ''),
    url,
  ]),
)

type Entry = readonly [id: string, title: string, unlock?: MusicUnlock]
type AlbumDef = readonly [name: string, entries: readonly Entry[]]
type ArtistDef = readonly [name: string, albums: readonly AlbumDef[]]

const k = (id: string, title: string): Entry => [`character/${id}`, title, 'king']
const c = (id: string, title: string): Entry => [`character/${id}`, title, 'contact']
const a = (id: string, title: string): Entry => [`character/${id}`, title, 'always']
const h = (id: string, title: string): Entry => [`character/${id}`, title]
const z = (id: string, title: string): Entry => [`battle/${id}`, title, 'zone']
const v = (id: string, title: string): Entry => [`villages/village-${id}`, title, 'zone']

const DEFS: readonly ArtistDef[] = [
  [
    'DJ Algorithme & les Abonnés',
    [
      [
        'Lâchez un pouce',
        [
          k('siphanus', 'Siphanus'),
          k('norman', 'Norman'),
          k('thais-descufion', 'Thaïs Descufion'),
          k('androu-tarte', 'Androu Tarte'),
        ],
      ],
      [
        'Coupez-lui le micro',
        [
          k('pascal-proute', 'Pascal Proute'),
          k('alice-cordonbleu', 'Alice Cordonbleu'),
          k('jk-ralwing', 'JK Ralwing'),
          k('marine-lahaine', 'Marine Lahaine'),
        ],
      ],
    ],
  ],
  [
    'Les Excellences',
    [
      [
        'Sommet des chefs',
        [
          k('marcon', 'Marcon'),
          k('elisabeth-borgne', 'Élisabeth Borgne'),
          k('donald-trompe', 'Donald Trompe'),
          k('vladimir-putain', 'Vladimir Putain'),
        ],
      ],
      [
        'Ma statue d\'abord',
        [
          k('etron-muscle', 'Étron Muscle'),
          k('picassos', 'Picassos'),
          k('bouba', 'Bouba'),
          k('elizabeth-homeless', 'Elizabeth Homeless'),
        ],
      ],
    ],
  ],
  [
    'Le Chœur des Âmes Pures',
    [
      [
        'Sermons du dimanche',
        [
          k('labbe-biere', 'Labbé Bière'),
          k('glandhi', 'Glandhi'),
          k('monique-cerisier', 'Monique Cerisier'),
          k('charles-manoir', 'Charles Manoir'),
        ],
      ],
    ],
  ],
  [
    'Les Piliers de Comptoir',
    [
      [
        'Tournée du patron',
        [
          a('patrick-balkanusse', 'Patrick Balkanusse'),
          c('gerard-despoivrieu', 'Gérard Despoivrieu'),
          c('francois-filou', 'François Filou'),
          h('bernard-tapi-vert', 'Bernard Tapi-Vert'),
        ],
      ],
      [
        'Messagers du cyber',
        [
          c('eric-zemmerde', 'Éric Zemmerde'),
          c('jordan-bavardella', 'Jordan Bavardella'),
          c('nadine-moranus', 'Nadine Moranus'),
        ],
      ],
      [
        'Ouverture de la chasse',
        [
          ['appeaux/palombiere', 'Affût à la Palombière'],
          ['appeaux/duel', 'Zemmerde abat ses cartes'],
        ],
      ],
    ],
  ],
  [
    'Les Dresseurs du Dimanche',
    [
      [
        'Adversaires des mini-jeux',
        [
          h('afida-tourments', 'Afida Tourments'),
          h('emilie-louise', 'Émilie Louise'),
          h('magalie-bredouille', 'Magalie Bredouille'),
          h('sachatte', 'Sachatte'),
        ],
      ],
      [
        'Les ex-champions',
        [
          a('caillou', 'Caillou'),
          a('ondejeune', 'Ondejeune'),
          h('aife', 'aife'),
          h('au-veau-couche', 'Au Veau Couché'),
        ],
      ],
    ],
  ],
  [
    'Professeur Merdant & les Badges',
    [
      [
        'Tournée des arènes',
        [
          ['arenas/arena20', 'Arène 20', 20],
          ['arenas/arena40', 'Arène 40', 40],
          ['arenas/arena60', 'Arène 60', 60],
          ['arenas/arena80', 'Arène 80', 80],
          ['arenas/arena99', 'Arène 99', 99],
        ],
      ],
      [
        'Cours du soir',
        [
          ['character/prof-merdant', 'Professeur Merdant', 20],
          ['arenas/preparation', 'Échauffement avant l\'arène', 20],
          ['dojo', 'Dojo'],
        ],
      ],
    ],
  ],
  [
    'Les Bouseux Associés',
    [
      [
        'Kékette Sessions',
        [
          z('plaine-kekette', 'Plaine Kékette'),
          z('bois-de-bouffon', 'Bois de Bouffon'),
          z('chemin-du-slip', 'Chemin du Slip'),
          z('ravin-fesse-molle', 'Ravin Fesse Molle'),
        ],
      ],
      [
        'Marais & Précipices',
        [
          z('precipice-nanard', 'Précipice Nanard'),
          z('marais-moudugenou', 'Marais Moudugenou'),
          z('forteresse-petmoalfiak', 'Forteresse Petmoalfiak'),
          z('route-du-nawak', 'Route du Nawak'),
        ],
      ],
    ],
  ],
  [
    'Catacombes Philharmoniaque',
    [
      [
        'Sous Terre',
        [
          z('mont-dracatombe', 'Mont Dracatombe'),
          z('catacombes-merdifientes', 'Catacombes Merdifientes'),
          z('route-aguicheuse', 'Route Aguicheuse'),
          z('vallee-des-chieurs', 'Vallée des Chieurs'),
        ],
      ],
      [
        'Relous & Compagnie',
        [
          z('trou-du-bide', 'Trou du Bide'),
          z('lac-aux-relous', 'Lac aux Relous'),
          z('zone-giga-zob', 'Zone Giga-Zob'),
          ['battle/route-so-dom', 'Route So Dom', 'zone'],
        ],
      ],
    ],
  ],
  [
    'Kouillasse Légends Inc.',
    [
      [
        'Dernière ligne droite',
        [
          z('mont-kouillasse', 'Mont Kouillasse'),
          z('paturage-crado', 'Pâturage Crado'),
          z('canyon-a-la-derp', 'Canyon à la Derp'),
          z('cratere-des-legends', 'Cratère des Légends'),
        ],
      ],
    ],
  ],
  [
    'Fanfare Municipale de Boule-sur-Merde',
    [
      [
        'Marchés du samedi',
        [
          v('veaux-du-gland', 'Veaux du Gland'),
          v('boule', 'Boule'),
          v('paume', 'Paume'),
          v('caca-boudin', 'Caca Boudin'),
        ],
      ],
      [
        'Kermesses & Citadelle',
        [
          v('cassos-land', 'Cassos Land'),
          v('clitoland', 'Clitoland'),
          v('giga-schlag', 'Giga Schlag'),
          ['villages/village-f', 'Village F'],
        ],
      ],
    ],
  ],
  [
    'Musique d\'Ascenseur Généralisée',
    [
      [
        'Boutiques & Basses-cours',
        [
          ['shop', 'Boutique'],
          ['poulailler', 'Poulailler'],
          ['breeding', 'Élevage'],
          ['games/mini-game', 'Mini-jeux'],
          ['games/douane-guichet', 'Douane : au guichet'],
          ['games/douane-soupcon', 'Douane : soupçons'],
        ],
      ],
      [
        'Labo clandestin',
        [
          ['laboratory/space', 'Laboratoire : espace'],
          ['laboratory/battle', 'Laboratoire : combat'],
        ],
      ],
    ],
  ],
  [
    'Les Têtes de Menu',
    [
      [
        'Écran d\'accueil',
        [
          ['home/techno-kekette', 'Techno Kekette'],
          ['home/street-slip', 'Street Slip'],
          ['home/post-punk-slip', 'Post-punk de Slip'],
          ['home/synthwave-nawak', 'Synthwave Nawak'],
          ['home/eurodance-camping', 'Eurodance de camping'],
          ['festival/sono-balcon', 'Sono sur le balcon'],
        ],
      ],
    ],
  ],
  [
    'Les Videurs',
    [
      [
        'Nuits au Schlagumba',
        [
          ['club/caca-groove', 'Caca Groove'],
          ['club/slip-paillettes', 'Slip à paillettes'],
          ['club/reflux-gastrique', 'Reflux gastrique'],
        ],
      ],
      [
        'After au parking',
        [
          ['club/gueule-de-bois', 'Gueule de bois'],
          ['club/vache-folle', 'Vache folle'],
          ['club/marteau-pilon', 'Marteau-pilon'],
          ['club/lever-du-jour', 'Lever du jour'],
          ['club/bus-de-nuit', 'Bus de nuit'],
          ['club/slow-qui-colle', 'Le slow qui colle'],
          ['club/troupeau', 'Le troupeau'],
          ['club/neon-sale', 'Néon sale'],
          ['club/peage-de-nuit', 'Péage de nuit'],
          ['club/boule-77', 'Fièvre du mardi soir'],
          ['club/cave-a-vin', 'Cave à vin'],
          ['club/robot-du-dimanche', 'Robot du dimanche'],
          ['club/evier-bouche', 'Évier bouché'],
          ['club/bouillie-808', 'Bouillie 808'],
          ['club/frigo-vide', 'Frigo vide'],
          ['club/banc-public', 'Banc public'],
          ['club/chute-libre', 'Chute libre'],
        ],
      ],
    ],
  ],
  [
    'L\'Orchestre de l\'Anomalie',
    [
      [
        'Bande originale du film',
        [
          ['anomaly/tragedie', 'La Tragédie', 'anomaly'],
          ['anomaly/merdant', 'La Méthode', 'anomaly'],
          ['anomaly/fanfare', 'La Fête', 'anomaly'],
        ],
      ],
    ],
  ],
]

const slug = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const tracks: MusicTrack[] = []
const albums: MusicAlbum[] = []
const artists: MusicArtist[] = []
for (const [artistName, albumDefs] of DEFS) {
  const artistId = slug(artistName)
  const albumIds: string[] = []
  for (const [albumName, entries] of albumDefs) {
    const albumId = `${artistId}/${slug(albumName)}`
    albumIds.push(albumId)
    albums.push({
      id: albumId,
      name: albumName,
      artist: artistId,
      tracks: entries.map(e => e[0]),
    })
    for (const [id, title, unlock] of entries) {
      tracks.push({
        id,
        title,
        url: musicFiles[id] ?? '',
        artist: artistId,
        album: albumId,
        unlock,
      })
    }
  }
  const secret = albumDefs.every(([, entries]) => entries.every(e => e[2] === 'anomaly'))
  artists.push({
    id: artistId,
    name: artistName,
    albums: albumIds,
    secret,
  })
}

export const musicTracks: readonly MusicTrack[] = tracks
export const musicAlbums: readonly MusicAlbum[] = albums
export const musicArtists: readonly MusicArtist[] = artists

const byId = new Map(tracks.map(t => [t.id, t]))
/** Urls carry `/public` in development, which the audio store strips. */
const clean = (url: string) => url.replace('/public', '')
const byUrl = new Map(tracks.filter(t => t.url).map(t => [
  clean(t.url),
  t,
]))

export function getMusicTrack(id: string): MusicTrack | undefined {
  return byId.get(id)
}

/** Track of a played url (the game passes the url given by `data/music.ts`). */
export function findMusicByUrl(url: string): MusicTrack | undefined {
  const known = byUrl.get(clean(url))
  if (known)
    return known
  // Some panels play a plain `/audio/musics/<id>.ogg` path (shop, dojo, labo…),
  // while the catalog urls are hashed by the build: match on the id instead.
  const id = clean(url).split('/audio/musics/')[1]?.replace(/\.ogg$/, '')
  return id
    ? byId.get(id)
    : undefined
}

export function getMusicAlbum(id: string): MusicAlbum | undefined {
  return albums.find(x => x.id === id)
}

export function getMusicArtist(id: string): MusicArtist | undefined {
  return artists.find(x => x.id === id)
}
