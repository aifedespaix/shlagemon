import type { VfMissionId } from '~/data/villageF'
import type { VfPosterArt } from '~/data/villageFPosterArt'

/** Les pochoirs : tracés dans un carré de 100 (pleins, ou au trait avec `line`), ou des lettres. `need` = étoiles à cumuler. */
export interface Stencil { id: string, need: number, size: number, d?: string, line?: number, text?: boolean }

export const VF_STENCILS: readonly Stencil[] = [
  {
    id: 'moustache',
    need: 0,
    size: 0.56,
    d: 'M50 46C42 36 28 38 22 50C18 58 10 58 6 48C4 66 20 74 34 68C42 66 47 60 50 55C53 60 58 66 66 68C80 74 96 66 94 48C90 58 82 58 78 50C72 38 58 36 50 46Z',
  },
  {
    id: 'clownNose',
    need: 0,
    size: 0.3,
    d: 'M50 8A42 42 0 1 0 50.1 8ZM32 28C40 20 50 20 54 24C46 28 38 34 34 42C28 38 28 32 32 28Z',
  },
  {
    id: 'crown',
    need: 0,
    size: 0.6,
    d: 'M8 80L6 22L30 46L50 8L70 46L94 22L92 80ZM10 86H90V96H10Z',
  },
  {
    id: 'anarchyA',
    need: 0,
    size: 0.66,
    d: 'M50 5A45 45 0 1 0 50.1 5M24 88L50 8L76 88M24 62L80 62',
    line: 9,
  },
  {
    id: 'donkeyEars',
    need: 0,
    size: 0.92,
    d: 'M28 94C4 66 0 14 16 4C34 8 48 50 44 90ZM72 94C96 66 100 14 84 4C66 8 52 50 56 90Z',
  },
  {
    id: 'arrows',
    need: 0,
    size: 0.7,
    d: 'M46 10L16 76M16 76L16 56M16 76L33 68M70 10L40 84M40 84L40 64M40 84L57 76M94 10L64 92M64 92L64 72M64 92L81 84',
    line: 9,
  },
  {
    id: 'rainbowHeart',
    need: 0,
    size: 0.6,
    d: 'M50 92C6 62 2 22 28 14C40 11 48 20 50 30C52 20 60 11 72 14C98 22 94 62 50 92Z',
  },
  {
    id: 'no',
    need: 0,
    size: 0.94,
    text: true,
  },
  {
    id: 'antifa',
    need: 0,
    size: 0.94,
    text: true,
  },
  {
    id: 'star',
    need: 0,
    size: 0.66,
    d: 'M50 4L62 37L97 39L69 60L79 94L50 74L21 94L31 60L3 39L38 37Z',
  },
  {
    id: 'equality',
    need: 0,
    size: 0.55,
    d: 'M10 26H90V42H10ZM10 58H90V74H10Z',
  },
  {
    id: 'glasses',
    need: 0,
    size: 0.66,
    d: 'M26 24A22 22 0 1 0 26.1 24ZM26 34A12 12 0 1 0 26.1 34ZM74 34A22 22 0 1 0 74.1 34ZM74 44A12 12 0 1 0 74.1 44ZM46 44L54 48L52 58L44 54Z',
  },
  {
    id: 'horns',
    need: 0,
    size: 0.8,
    d: 'M44 90C12 78 4 38 16 6C22 40 34 54 48 66ZM56 90C88 78 96 38 84 6C78 40 66 54 52 66Z',
  },
  {
    id: 'shush',
    need: 0,
    size: 0.94,
    text: true,
  },
  {
    id: 'rat',
    need: 3,
    size: 0.8,
    d: 'M14 66C16 40 46 28 64 42C68 28 86 28 84 44L98 60L80 68C74 78 66 80 58 80L62 90H50L46 82L34 80L28 90H16L22 74ZM76 52A4 4 0 1 0 76.1 52ZM14 66C-2 68 0 96 30 96V90C10 90 6 76 18 72Z',
  },
  {
    id: 'bolt',
    need: 3,
    size: 0.66,
    d: 'M58 2L14 58L46 58L34 98L86 36L54 36L74 2Z',
  },
  {
    id: 'tear',
    need: 3,
    size: 0.32,
    d: 'M50 4C76 46 86 58 82 74C76 102 24 102 18 74C14 58 24 46 50 4Z',
  },
  {
    id: 'brows',
    need: 3,
    size: 0.55,
    d: 'M4 62C14 30 40 32 48 50L44 62C32 46 18 48 4 62ZM96 62C86 30 60 32 52 50L56 62C68 46 82 48 96 62Z',
  },
  {
    id: 'boo',
    need: 3,
    size: 0.94,
    text: true,
  },
  {
    id: 'exclamation',
    need: 6,
    size: 0.66,
    d: 'M38 4H62L57 66H43ZM40 74H60V96H40Z',
  },
  {
    id: 'question',
    need: 6,
    size: 0.66,
    d: 'M24 34C24 -2 78 -2 78 32C78 52 58 52 58 68H42C42 44 62 44 62 32C62 18 40 18 40 34ZM42 76H59V94H42Z',
  },
  {
    id: 'gapSmile',
    need: 6,
    size: 0.5,
    d: 'M6 34H94C92 82 8 82 6 34ZM20 34H34V52H20ZM46 34H60V52H46ZM66 62H78V74L66 72Z',
  },
  {
    id: 'clownMouth',
    need: 6,
    size: 0.55,
    d: 'M4 34C30 48 70 48 96 34C98 86 2 86 4 34ZM20 52C40 62 60 62 80 52C72 74 28 74 20 52Z',
  },
  {
    id: 'pigNose',
    need: 6,
    size: 0.36,
    d: 'M50 18C82 18 96 34 96 52C96 70 82 84 50 84C18 84 4 70 4 52C4 34 18 18 50 18ZM32 38A7 13 0 1 0 32.1 38ZM68 38A7 13 0 1 0 68.1 38Z',
  },
  {
    id: 'shame',
    need: 6,
    size: 0.94,
    text: true,
  },
  {
    id: 'n161',
    need: 6,
    size: 0.94,
    text: true,
  },
  {
    id: 'poo',
    need: 10,
    size: 0.55,
    d: 'M14 92C0 72 18 62 30 66C22 50 36 40 46 44C40 28 56 22 52 4C76 14 76 36 66 44C84 44 88 58 74 66C98 64 100 84 86 92Z',
  },
  {
    id: 'fly',
    need: 10,
    size: 0.45,
    d: 'M50 34C64 34 64 82 50 90C36 82 36 34 50 34ZM44 40C18 6 -4 30 10 50C22 62 40 56 44 48ZM56 40C82 6 104 30 90 50C78 62 60 56 56 48ZM50 12A9 9 0 1 0 50.1 12Z',
  },
  {
    id: 'halo',
    need: 10,
    size: 0.6,
    d: 'M50 24C-2 24 -2 74 50 74C102 74 102 24 50 24ZM50 38C82 38 82 60 50 60C18 60 18 38 50 38Z',
  },
  {
    id: 'tongue',
    need: 10,
    size: 0.45,
    d: 'M8 16Q50 44 92 16V32Q80 44 68 46C76 108 24 108 32 46Q20 44 8 32ZM47 50H53V78H47Z',
  },
  {
    id: 'eyepatch',
    need: 10,
    size: 0.7,
    d: 'M2 14L98 46L95 55L2 24ZM52 30C76 30 90 40 84 58C76 78 52 68 50 50Z',
  },
  {
    id: 'thumbDown',
    need: 10,
    size: 0.66,
    d: 'M10 10H30V58H10ZM36 10H78C90 10 94 20 88 26C96 30 96 40 88 43C94 50 90 60 78 58H64C70 74 68 94 56 94C48 92 52 78 44 68L36 58Z',
  },
  {
    id: 'resist',
    need: 10,
    size: 0.94,
    text: true,
  },
  {
    id: 'notHere',
    need: 10,
    size: 0.94,
    text: true,
  },
  {
    id: 'forbidden',
    need: 15,
    size: 0.8,
    d: 'M50 2A48 48 0 1 0 50.1 2ZM50 18A32 32 0 1 0 50.1 18ZM18 28L28 18L82 72L72 82Z',
  },
  {
    id: 'bin',
    need: 15,
    size: 0.66,
    d: 'M10 18H38V4H62V18H90V30H10ZM18 36H82L74 98H26ZM34 44H42L44 90H38ZM58 44H66L62 90H56Z',
  },
  {
    id: 'broom',
    need: 15,
    size: 0.75,
    d: 'M70 2L82 8L52 58L40 52ZM32 50L62 66L46 98L4 74Z',
  },
  {
    id: 'ghost',
    need: 15,
    size: 0.66,
    d: 'M16 98V44C16 -12 84 -12 84 44V98L72 84L61 98L50 84L39 98L28 84ZM36 30A8 11 0 1 0 36.1 30ZM64 30A8 11 0 1 0 64.1 30Z',
  },
  {
    id: 'flame',
    need: 15,
    size: 0.66,
    d: 'M50 98C16 94 10 62 30 42C32 56 40 58 44 56C32 36 44 14 62 2C56 28 86 40 84 68C82 88 70 96 50 98ZM50 90C68 88 68 66 56 56C56 68 48 70 44 66C32 76 36 88 50 90Z',
  },
  {
    id: 'solidarity',
    need: 15,
    size: 0.94,
    text: true,
  },
  {
    id: 'noGods',
    need: 15,
    size: 0.94,
    text: true,
  },
  {
    id: 'peace',
    need: 21,
    size: 0.66,
    d: 'M50 6A44 44 0 1 0 50.1 6M50 6L50 94M50 50L20 81M50 50L80 81',
    line: 10,
  },
  {
    id: 'sun',
    need: 21,
    size: 0.75,
    d: 'M50 28A22 22 0 1 0 50.1 28ZM45 0H55V20H45ZM45 80H55V100H45ZM0 45H20V55H0ZM80 45H100V55H80ZM12 19L19 12L33 26L26 33ZM67 74L74 67L88 81L81 88ZM81 12L88 19L74 33L67 26ZM26 67L33 74L19 88L12 81Z',
  },
  {
    id: 'rainbow',
    need: 21,
    size: 0.8,
    d: 'M2 82C2 2 98 2 98 82H86C86 20 14 20 14 82ZM20 82C20 28 80 28 80 82H68C68 46 32 46 32 82ZM38 82C38 54 62 54 62 82H54C54 68 46 68 46 82Z',
  },
  {
    id: 'skull',
    need: 21,
    size: 0.7,
    d: 'M24 66C0 50 8 4 50 4C92 4 100 50 76 66V94H63V82H56V94H44V82H37V94H24ZM34 32A11 11 0 1 0 34.1 32ZM66 32A11 11 0 1 0 66.1 32ZM50 52L43 68H57Z',
  },
  {
    id: 'chain',
    need: 21,
    size: 0.8,
    d: 'M2 36H40V64H2ZM12 45H30V55H12ZM60 36H98V64H60ZM70 45H88V55H70ZM40 8L49 30L38 28ZM60 8L51 30L62 28ZM40 92L49 70L38 72ZM60 92L51 70L62 72Z',
  },
  {
    id: 'noPasaran',
    need: 21,
    size: 0.94,
    text: true,
  },
  {
    id: 'fist',
    need: 28,
    size: 0.66,
    d: 'M28 98V66L14 48V28C14 20 29 20 29 28V42H32V14C32 6 47 6 47 14V42H50V10C50 2 65 2 65 10V42H68V18C68 10 83 10 83 18V62L71 78V98ZM30 52H62C69 52 69 63 62 63H40Z',
  },
  {
    id: 'cat',
    need: 28,
    size: 0.75,
    d: 'M20 98C6 82 10 56 28 48L20 12L40 30H54L74 10L68 48C76 54 80 68 76 80C88 76 90 60 84 48L94 44C106 72 92 94 68 94V98ZM36 40A5 5 0 1 0 36.1 40ZM58 40A5 5 0 1 0 58.1 40Z',
  },
  {
    id: 'flag',
    need: 28,
    size: 0.7,
    d: 'M10 2H20V98H10ZM22 8C46 -4 62 24 94 10V56C64 70 48 42 22 54Z',
  },
  {
    id: 'rose',
    need: 28,
    size: 0.7,
    d: 'M50 2C72 2 86 18 82 36C78 54 64 60 50 60C36 60 22 54 18 36C14 18 28 2 50 2ZM50 14C38 18 34 32 42 40C52 48 68 40 66 28C62 18 50 22 50 30L56 32C56 40 42 38 44 30C44 22 52 18 62 20C58 14 54 14 50 14ZM46 60H54V100H46ZM46 82C28 84 18 74 16 64C32 62 44 68 46 82ZM54 90C70 92 82 80 84 70C68 70 56 76 54 90Z',
  },
  {
    id: 'siamo',
    need: 28,
    size: 0.94,
    text: true,
  },
  {
    id: 'megaphone',
    need: 36,
    size: 0.8,
    d: 'M6 38H26L72 10V90L26 62H6ZM26 68H40L48 96H34ZM78 30L96 20L99 28L82 38ZM80 46H100V56H80ZM82 64L99 74L96 82L78 72Z',
  },
  {
    id: 'dove',
    need: 36,
    size: 0.8,
    d: 'M4 52L30 46C34 30 22 16 10 6C42 6 56 26 58 40C66 28 80 28 86 36L98 40L86 45C84 68 66 82 44 80L18 96L26 72C16 68 8 60 4 52ZM78 38A3 3 0 1 0 78.1 38Z',
  },
  {
    id: 'barricade',
    need: 36,
    size: 0.85,
    d: 'M2 48H98V62H2ZM2 72H98V86H2ZM12 36H26V98H12ZM74 36H88V98H74ZM42 2L74 40L66 47L34 9Z',
  },
]

export type PosterWho = 'proute' | 'zemmerde' | 'lahaine' | 'trompe' | 'putain' | 'muscle' | 'bavardella' | 'marcon' | 'moranus' | 'filou' | 'ralwing' | 'cordonbleu' | 'tarte' | 'descufion'

export interface PosterWall {
  id: string
  /** Portrait du facho (sert aussi à placer les pochoirs sur son visage), ou un dessin. */
  who: PosterWho | 'art'
  character?: string
  /** Affiche sans portrait : son pictogramme. */
  art?: VfPosterArt
  /** Le facho qui signe une affiche dessinée. */
  by?: PosterWho
  /** Affiche tout en texte : sa mise en page. */
  plain?: number
  bk: string
  ink: string
  acc: string
  /** Rang du slogan parmi ceux de ce facho dans ce village (pas pour un détournement). */
  slogan?: number
  /** Détournement : le seul pochoir de ce mur barre des lettres ou en ajoute une. */
  twist?: boolean
}

/** Le portrait de chacun et ses couleurs d'affiche (fond, texte, aplat), en alternance. */
const PEOPLE: Record<PosterWho, { character: string, colors: readonly (readonly [string, string, string])[] }> = {
  proute: {
    character: 'pascal-proute',
    colors: [
      ['#ffd400', '#111', '#b91c1c'],
      ['#b91c1c', '#fff', '#ffd400'],
      ['#111827', '#fff', '#ffd400'],
    ],
  },
  zemmerde: {
    character: 'eric-zemmerde',
    colors: [
      ['#17120c', '#f5e9c8', '#d4a017'],
      ['#f5e9c8', '#17120c', '#7f1d1d'],
    ],
  },
  lahaine: {
    character: 'marine-lahaine',
    colors: [
      ['#1e3a8a', '#fff', '#f1f5f9'],
      ['#f1f5f9', '#1e3a8a', '#60a5fa'],
    ],
  },
  trompe: {
    character: 'donald-trompe',
    colors: [
      ['#b91c1c', '#fff', '#fde047'],
      ['#1e3a8a', '#fff', '#f87171'],
    ],
  },
  putain: {
    character: 'vladimir-putain',
    colors: [
      ['#14532d', '#fff', '#d1d5db'],
      ['#7f1d1d', '#fff', '#fbbf24'],
    ],
  },
  muscle: {
    character: 'etron-muscle',
    colors: [
      ['#000', '#fff', '#ef4444'],
      ['#0f172a', '#fff', '#38bdf8'],
    ],
  },
  bavardella: {
    character: 'jordan-bavardella',
    colors: [
      ['#0f172a', '#fff', '#38bdf8'],
      ['#e0f2fe', '#0c4a6e', '#0ea5e9'],
    ],
  },
  marcon: {
    character: 'marcon',
    colors: [
      ['#1d4ed8', '#fff', '#fbbf24'],
    ],
  },
  moranus: {
    character: 'nadine-moranus',
    colors: [
      ['#f8fafc', '#b91c1c', '#1e3a8a'],
      ['#be185d', '#fff', '#fbcfe8'],
    ],
  },
  filou: {
    character: 'francois-filou',
    colors: [
      ['#334155', '#fff', '#93c5fd'],
      ['#fef3c7', '#1f2937', '#a16207'],
    ],
  },
  ralwing: {
    character: 'jk-ralwing',
    colors: [
      ['#3b0764', '#fff', '#c4b5fd'],
      ['#fae8ff', '#4a044e', '#a21caf'],
    ],
  },
  cordonbleu: {
    character: 'alice-cordonbleu',
    colors: [
      ['#fdba74', '#431407', '#c2410c'],
      ['#431407', '#fff', '#fdba74'],
    ],
  },
  tarte: {
    character: 'androu-tarte',
    colors: [
      ['#111', '#facc15', '#a3a3a3'],
      ['#7f1d1d', '#fff', '#facc15'],
    ],
  },
  descufion: {
    character: 'thais-descufion',
    colors: [
      ['#fbcfe8', '#831843', '#db2777'],
      ['#fff7ed', '#7c2d12', '#fb923c'],
    ],
  },
}

/** Chaque village a ses affiches : le nombre de slogans par facho (textes dans Tags.i18n.yml). */
export const VF_POSTERS: Record<VfMissionId, Partial<Record<PosterWho, number>>> = {
  veaux: { proute: 9, moranus: 6, zemmerde: 4 },
  boule: { zemmerde: 7, lahaine: 6, filou: 5 },
  paume: {
    bavardella: 9,
    proute: 5,
    descufion: 5,
    marcon: 1,
  },
  caca: { lahaine: 8, bavardella: 6, ralwing: 5 },
  cassos: { muscle: 10, cordonbleu: 5, proute: 5 },
  clito: { tarte: 10, cordonbleu: 5, descufion: 5 },
  giga: { trompe: 9, putain: 6, muscle: 4 },
}

/** Nombre de mises en page des affiches tout en texte. */
export const VF_PLAIN_LAYOUTS = 3

/** Les couleurs des affiches dessinées : fond, texte, aplat sous le dessin. */
const ART_COLORS: Record<VfPosterArt, readonly [string, string, string]> = {
  bench: ['#14532d', '#fff', '#d9f99d'],
  wall: ['#1e3a8a', '#fff', '#bae6fd'],
  rainbow: ['#1f2937', '#fff', '#d1d5db'],
  camera: ['#facc15', '#111', '#fef9c3'],
  barbed: ['#7f1d1d', '#fff', '#fed7aa'],
  boot: ['#b91c1c', '#fff', '#fecaca'],
  books: ['#111827', '#fff', '#fde68a'],
  pan: ['#9d174d', '#fff', '#fbcfe8'],
  soup: ['#3f3f46', '#fff', '#fef3c7'],
  press: ['#0c4a6e', '#fff', '#7dd3fc'],
  pizza: ['#166534', '#fff', '#fecaca'],
  yacht: ['#1e1b4b', '#fde68a', '#bae6fd'],
  label: ['#f8fafc', '#1e3a8a', '#93c5fd'],
  plane: ['#0369a1', '#fff', '#e0f2fe'],
  coffee: ['#78350f', '#fff', '#fde68a'],
  digits: ['#4c1d95', '#fff', '#ddd6fe'],
}

/**
 * Les affiches dessinées de chaque village, signées par un facho du coin selon
 * ses marottes. Leurs slogans alternent d'un village à l'autre.
 */
export const VF_ART_POSTERS: Record<VfMissionId, Partial<Record<VfPosterArt, PosterWho>>> = {
  veaux: {
    bench: 'moranus',
    barbed: 'moranus',
    camera: 'proute',
    pan: 'proute',
    books: 'zemmerde',
    boot: 'zemmerde',
    pizza: 'proute',
    yacht: 'proute',
    label: 'moranus',
    digits: 'zemmerde',
  },
  boule: {
    books: 'zemmerde',
    wall: 'lahaine',
    press: 'zemmerde',
    rainbow: 'zemmerde',
    bench: 'filou',
    soup: 'lahaine',
    digits: 'zemmerde',
    coffee: 'filou',
    pizza: 'lahaine',
    plane: 'filou',
  },
  paume: {
    camera: 'proute',
    pan: 'descufion',
    wall: 'proute',
    soup: 'proute',
    rainbow: 'descufion',
    press: 'bavardella',
    plane: 'bavardella',
    label: 'bavardella',
    pizza: 'bavardella',
    coffee: 'descufion',
  },
  caca: {
    wall: 'lahaine',
    soup: 'lahaine',
    rainbow: 'ralwing',
    barbed: 'lahaine',
    bench: 'bavardella',
    books: 'ralwing',
    pizza: 'bavardella',
    coffee: 'ralwing',
    yacht: 'bavardella',
    digits: 'lahaine',
  },
  cassos: {
    press: 'muscle',
    boot: 'proute',
    bench: 'muscle',
    camera: 'cordonbleu',
    soup: 'proute',
    barbed: 'cordonbleu',
    yacht: 'muscle',
    plane: 'muscle',
    label: 'proute',
    coffee: 'cordonbleu',
  },
  clito: {
    pan: 'descufion',
    rainbow: 'descufion',
    boot: 'tarte',
    books: 'descufion',
    camera: 'cordonbleu',
    press: 'tarte',
    yacht: 'tarte',
    pizza: 'cordonbleu',
    plane: 'tarte',
    label: 'cordonbleu',
  },
  giga: {
    wall: 'trompe',
    barbed: 'putain',
    camera: 'muscle',
    press: 'putain',
    boot: 'putain',
    bench: 'trompe',
    yacht: 'muscle',
    digits: 'trompe',
    label: 'trompe',
    pizza: 'muscle',
  },
}

const TWISTS = { vote: 'zemmerde', control: 'trompe', order: 'lahaine' } as const
const VILLAGE_TWISTS: Partial<Record<VfMissionId, readonly (keyof typeof TWISTS)[]>> = {
  veaux: ['vote'],
  boule: ['vote', 'order'],
  caca: ['order'],
  giga: ['control'],
}

function wall(id: string, who: PosterWho, colors = 0): PosterWall {
  const { character, colors: all } = PEOPLE[who]
  const [bk, ink, acc] = all[colors % all.length]
  return { id, who, character, bk, ink, acc }
}

/** Le style d'une affiche : portrait, dessin, ou tout en texte. */
export function vfPosterStyle(w: PosterWall): 'face' | 'art' | 'text' {
  return w.art
    ? 'art'
    : w.plain === undefined
      ? 'face'
      : 'text'
}

/**
 * Les murs d'un village, mélangés à chaque visite : jamais deux affiches du
 * même style à la suite, et si possible pas deux du même facho. Le premier
 * n'est jamais un détournement : on commence avec le pochoir de son choix.
 */
export function vfWalls(mission: VfMissionId, random = Math.random): PosterWall[] {
  // un slogan sur deux a son portrait, l'autre s'étale en grosses lettres
  let plain = 0
  const walls = Object.entries(VF_POSTERS[mission]).flatMap(([who, count]) =>
    Array.from({ length: count }, (_, i): PosterWall => ({
      ...wall(`${mission}-${who}-${i}`, who as PosterWho, i),
      slogan: i,
      plain: i % 2
        ? plain++ % VF_PLAIN_LAYOUTS
        : undefined,
    })))
  const village = Object.keys(VF_POSTERS).indexOf(mission)
  for (const [i, [art, by]] of (Object.entries(VF_ART_POSTERS[mission]) as [VfPosterArt, PosterWho][]).entries()) {
    const [bk, ink, acc] = ART_COLORS[art]
    walls.push({
      id: `${mission}-${art}`,
      who: 'art',
      art,
      by,
      bk,
      ink,
      acc,
      slogan: (village + i) % 2,
    })
  }
  for (const id of VILLAGE_TWISTS[mission] ?? []) {
    walls.push({
      ...wall(id, TWISTS[id]),
      slogan: 0,
      twist: true,
    })
  }
  return mix(walls, random)
}

function mix(walls: PosterWall[], random: () => number): PosterWall[] {
  const left = [...walls]
  const order: PosterWall[] = []
  const who = (w: PosterWall) => w.by ?? w.who
  while (left.length) {
    const last = order.at(-1)
    let pool = left.filter(w => last
      ? vfPosterStyle(w) !== vfPosterStyle(last)
      : !w.twist)
    if (!pool.length)
      pool = left
    // on pioche dans le style le plus fourni : aucun ne reste seul à la fin
    const count = (w: PosterWall) => left.filter(o => vfPosterStyle(o) === vfPosterStyle(w)).length
    const most = Math.max(...pool.map(count))
    pool = pool.filter(w => count(w) === most)
    const others = pool.filter(w => !last || who(w) !== who(last))
    if (others.length)
      pool = others
    const next = pool[Math.floor(random() * pool.length)]
    order.push(next)
    left.splice(left.indexOf(next), 1)
  }
  return order
}

/** Rangement des pochoirs dans la fenêtre de choix. */
export const VF_STENCIL_GROUPS: readonly { id: 'face' | 'fight' | 'words' | 'misc', items: readonly string[] }[] = [
  {
    id: 'face',
    items: [
      'moustache',
      'clownNose',
      'crown',
      'donkeyEars',
      'glasses',
      'horns',
      'tear',
      'brows',
      'gapSmile',
      'clownMouth',
      'pigNose',
      'tongue',
      'eyepatch',
      'halo',
    ],
  },
  {
    id: 'fight',
    items: [
      'anarchyA',
      'arrows',
      'rainbowHeart',
      'star',
      'equality',
      'chain',
      'peace',
      'flag',
      'rose',
      'fist',
      'megaphone',
      'dove',
      'barricade',
    ],
  },
  {
    id: 'words',
    items: [
      'no',
      'antifa',
      'shush',
      'boo',
      'shame',
      'n161',
      'resist',
      'notHere',
      'solidarity',
      'noGods',
      'noPasaran',
      'siamo',
    ],
  },
  {
    id: 'misc',
    items: [
      'rat',
      'bolt',
      'exclamation',
      'question',
      'poo',
      'fly',
      'thumbDown',
      'forbidden',
      'bin',
      'broom',
      'ghost',
      'flame',
      'sun',
      'rainbow',
      'skull',
      'cat',
    ],
  },
]
