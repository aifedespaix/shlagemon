/** Un fasciste de la cinématique de l'anomalie. */
export interface Fascist {
  /** Dossier dans `public/characters`, et clé de sa réplique. */
  id: string
  name: string
  /** Hauteur de sa voix « gromelot » (note MIDI). */
  pitch: number
  /** Icône UnoCSS quand il n'a pas de portrait. */
  icon?: string
}

/** Les têtes d'affiche : une par une, plein écran. */
export const headliners: Fascist[] = [
  { id: 'marine-lahaine', name: 'Marine Lahaine', pitch: 48 },
  { id: 'eric-zemmerde', name: 'Éric Zemmerde', pitch: 41 },
  { id: 'donald-trompe', name: 'Donald Trompe', pitch: 36 },
  { id: 'pascal-proute', name: 'Pascal Proute', pitch: 60 },
  { id: 'vladimir-putain', name: 'Vladimir Putain', pitch: 31 },
  { id: 'patrick-balkanusse', name: 'Patrick Balkanusse', pitch: 43 },
  { id: 'alice-cordonbleu', name: 'Alice Cordonbleu', pitch: 57 },
]

/**
 * Tous les autres, qui parlent en même temps. N'y sont pas : le professeur
 * Merdant, Caillou, Ondéjeune et Sachatte.
 */
export const followers: Fascist[] = [
  { id: 'jordan-bavardella', name: 'Jordan Bavardella', pitch: 53 },
  { id: 'etron-muscle', name: 'Étron Muscle', pitch: 45 },
  { id: 'marcon', name: 'Emmanuel Marcon', pitch: 50 },
  { id: 'elisabeth-borgne', name: 'Élisabeth Borgne', pitch: 55 },
  { id: 'jk-ralwing', name: 'J.K. Râlwing', pitch: 58 },
  { id: 'thais-descufion', name: 'Thaïs d\'Escufion', pitch: 62 },
  { id: 'androu-tarte', name: 'Androu Tarte', pitch: 40 },
  { id: 'nadine-moranus', name: 'Nadine Moranus', pitch: 56 },
  {
    id: 'vincent-volore',
    name: 'Vincent Volloré',
    pitch: 38,
    icon: 'i-carbon-money',
  },
  { id: 'francois-filou', name: 'François Filou', pitch: 42 },
  { id: 'charles-manoir', name: 'Charles Manoir', pitch: 37 },
  { id: 'picassos', name: 'Picassos', pitch: 46 },
  { id: 'siphanus', name: 'Siphanus', pitch: 59 },
  { id: 'bouba', name: 'Bouba', pitch: 33 },
  { id: 'elizabeth-homeless', name: 'Elizabeth Homeless', pitch: 44 },
  { id: 'glandhi', name: 'Glandhi', pitch: 52 },
  { id: 'labbe-biere', name: 'L\'Abbé Bière', pitch: 39 },
  { id: 'norman', name: 'Norman le babysiter', pitch: 54 },
  { id: 'gerard-despoivrieu', name: 'Gérard Despoivrieu', pitch: 34 },
  { id: 'monique-cerisier', name: 'Monique Cerisier', pitch: 61 },
  { id: 'bernard-tapi-vert', name: 'Bernard Tapi-Vert', pitch: 47 },
  { id: 'magalie-bredouille', name: 'Magalie Bredouille', pitch: 51 },
  { id: 'emilie-louise', name: 'Émilie Louise', pitch: 49 },
  { id: 'afida-tourments', name: 'Afida Tourments', pitch: 63 },
]

/** Ceux qui descendent dans la rue avec le joueur. */
export const allies = [
  'caillou',
  'ondejeune',
  'sachatte',
] as const
