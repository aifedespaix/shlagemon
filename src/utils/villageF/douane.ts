/**
 * La Douane du Village F : fabrication des voyageurs, sans aucun texte. Chaque
 * réplique est désignée par une clé (et un rang dans sa liste) que le composant
 * traduit.
 */
export const SHIFT = 8
export const MAX_ERRORS = 3
export const TOWNS = [
  'Boule',
  'Paume',
  'Caca Boudin',
  'Clito Land',
  'Émmosüce',
]
export const QUESTION_IDS = [
  'who',
  'others',
  'sleeve',
  'pocket',
  'sing',
  'read',
  'yesterday',
  'change',
  'job',
  'animal',
  'tv',
  'hat',
  'food',
] as const
export type QuestionId = typeof QUESTION_IDS[number]
export type AskId = QuestionId | 'born' | 'why'
export type Mood = 'ok' | 'facho' | 'subtil' | 'piege' | 'milit'
type Kind = 'plain' | 'piege' | 'milit' | 'bad'

/** Une phrase traduisible : `i` désigne une entrée d'une liste, `params` peut contenir d'autres phrases. */
export interface Line { key: string, i?: number, params?: Record<string, Line | string | number> }
export interface DexMon { id: string, name: string, type: string }
export interface Seal { flipped: boolean, points: number }
export interface Signature { shape: Shape, count: number, amp: number, end: number, dots: number, big: boolean }
export type Mark = 'sig' | 'exp' | 'head' | 'seal' | 'mrz' | 'born' | 'level' | 'photo' | 'type'

export interface Traveller {
  mon: DexMon
  bad: boolean
  kind: Kind
  type: string
  born: string
  motive: Line
  expires: string
  head: string
  seal: Seal
  signature: string
  dexSignature: string
  dexLevel: number
  level: number
  mrz: string
  mirror: boolean
  hue: number
  sign: Line
  hello: Line
  asks: AskId[]
  answers: Partial<Record<AskId, Line>>
  moods: Partial<Record<AskId, Mood>>
  tells: Line[]
  marks: Mark[]
}

/** Nombre d'entrées de chaque liste de répliques. */
export type Sizes = (key: string) => number
export type Random = () => number

const SHAPES = [
  'wave',
  'spike',
  'loop',
  'step',
  'knot',
  'belly',
  'bolt',
  'bumps',
  'arc',
  'curl',
  'break',
] as const
type Shape = typeof SHAPES[number]
const TYPE_SHAPE: Record<string, Shape> = {
  eau: 'wave',
  feu: 'spike',
  plante: 'loop',
  glace: 'step',
  dragon: 'knot',
  poison: 'belly',
  electrique: 'bolt',
  insecte: 'bumps',
  normal: 'arc',
  psy: 'curl',
  spectre: 'break',
}

/** Un motif par forme : début x, largeur w, hauteur a ; la ligne de base est à y = 18. */
const STROKES: Record<Shape, (x: number, w: number, a: number) => string> = {
  wave: (x, w, a) => `C${x + w * 0.3} ${18 - a} ${x + w * 0.7} ${18 + a * 0.7} ${x + w} 18`,
  spike: (x, w, a) => `Q${x + w * 0.45} ${18 - a * 0.3} ${x + w * 0.5} ${18 - a * 1.5}Q${x + w * 0.6} ${18 - a * 0.3} ${x + w} 18`,
  loop: (x, w, a) => `C${x + w * 1.3} ${18 - a * 1.6} ${x - w * 0.3} ${18 - a * 1.6} ${x + w} 18`,
  step: (x, w, a) => `L${x + w * 0.25} ${18 - a}L${x + w * 0.6} ${18 - a}L${x + w * 0.75} 18L${x + w} 18`,
  knot: (x, w, a) => `C${x + w} ${18 - a * 2} ${x} ${18 + a} ${x + w * 0.5} ${18 - a * 0.5}S${x + w * 0.9} 22 ${x + w} 18`,
  belly: (x, w, a) => `C${x + w * 1.3} ${18 + a * 1.2} ${x - w * 0.3} ${18 + a * 1.2} ${x + w} 18`,
  bolt: (x, w, a) => `L${x + w * 0.55} ${18 - a * 1.3}L${x + w * 0.4} ${18 - a * 0.2}L${x + w} 18`,
  bumps: (x, w, a) => `q${w * 0.17} ${-a} ${w * 0.33} 0q${w * 0.17} ${-a} ${w * 0.33} 0q${w * 0.17} ${-a} ${w * 0.34} 0`,
  arc: (x, w, a) => `Q${x + w * 0.5} ${18 - a * 1.2} ${x + w} 18`,
  curl: (x, w, a) => `C${x + w} 18 ${x + w} ${18 - a * 1.4} ${x + w * 0.5} ${18 - a * 1.4}C${x + w * 0.1} ${18 - a * 1.4} ${x + w * 0.2} ${18 - a * 0.2} ${x + w * 0.6} ${18 - a * 0.5}Q${x + w * 0.8} 20 ${x + w} 18`,
  break: (x, w, a) => `Q${x + w * 0.2} ${18 - a * 1.2} ${x + w * 0.4} 18T${x + w * 0.75} 18M${x + w} 18`,
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
function seeded(seed: number): Random {
  let s = seed >>> 0
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296
}

/** L'identité du paraphe d'un Shlagémon : toujours la même, quel que soit le jour. */
export function signatureModel(mon: DexMon): Signature {
  const r = seeded(hash(mon.id))
  return {
    shape: TYPE_SHAPE[mon.type] ?? SHAPES[hash(mon.type) % SHAPES.length],
    count: 3 + Math.floor(r() * 3),
    amp: 7 + r() * 4,
    end: Math.floor(r() * 4),
    dots: Math.floor(r() * 3),
    big: r() > 0.5,
  }
}

/** Le tracé SVG, avec une main qui tremble un peu à chaque fois. */
export function drawSignature(m: Signature, random: Random = Math.random): string {
  const j = () => (random() - 0.5) * 1.3
  const w = 78 / m.count
  let x = 6
  let d = m.big
    ? `M${x + 2} ${5 + j()}Q${x - 4} 14 ${x} 18`
    : `M${x} ${18 + j()}`
  for (let i = 0; i < m.count; i++) {
    d += STROKES[m.shape](x, w + j() * 0.6, m.amp + j() * 1.4)
    x += w
  }
  if (m.end === 1)
    d += `M${x} ${22 + j()}L10 ${24 + j()}`
  if (m.end === 2)
    d += `q10 ${j()} 4 ${7 + j()}t-30 ${-1 + j()}`
  if (m.end === 3)
    d += `l${8 + j()} ${-12 + j()}`
  for (let i = 0; i < m.dots; i++) d += `M${30 + i * 9 + j()} ${3 + j()}a1.3 1.3 0 1 0 .1 0`
  return d
}

type Tell = 'talk' | 'story' | 'type' | 'sig' | 'exp' | 'head' | 'seal' | 'points' | 'mrz' | 'born' | 'level' | 'face' | 'color'
const EASY: Tell[] = [
  'talk',
  'type',
  'sig',
  'exp',
  'head',
  'seal',
  'color',
]
const HARD: Tell[] = [
  'talk',
  'story',
  'type',
  'sig',
  'exp',
  'head',
  'points',
  'mrz',
  'born',
  'level',
  'face',
]

/**
 * Crée un distributeur de voyageurs : chaque liste est épuisée avant de
 * resservir une réplique, même d'un service à l'autre.
 */
export function createCustoms(mons: readonly DexMon[], sizes: Sizes, random: Random = Math.random) {
  // Les dates suivent le calendrier : une carte « valide » l'est le jour où on joue.
  const year = new Date().getFullYear()
  /** Première année bissextile après celle-ci (suffisant jusqu'en 2096). */
  const leapYear = year + 4 - year % 4
  const decks = new Map<string, number[]>()
  const int = (n: number) => Math.floor(random() * n)
  const pick = <T>(list: readonly T[]) => list[int(list.length)]
  function shuffle<T>(list: T[]) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = int(i + 1)
      const swap = list[i]
      list[i] = list[j]
      list[j] = swap
    }
    return list
  }
  function draw(key: string, size = sizes(key)) {
    let deck = decks.get(key)
    if (!deck?.length) {
      deck = shuffle(Array.from({ length: size }, (_, i) => i))
      decks.set(key, deck)
    }
    return deck.pop()!
  }
  const line = (key: string): Line => ({
    key,
    i: draw(key),
  })
  const answer = (id: QuestionId, mood: Mood) => line(`q.${id}.${mood}`)
  const question = (id: AskId): Line => ({ key: `q.${id}.q` })
  const isQuestion = (id: AskId): id is QuestionId => id !== 'born' && id !== 'why'
  const cross = (id: 'born' | 'why', x: Line | string): Line => ({
    ...line(id === 'born'
      ? 'bornOk'
      : 'whyOk'),
    params: { x },
  })

  function forge(model: Signature, level: number) {
    const variants: [Signature, string][] = [
      [
        {
          ...model,
          shape: pick(SHAPES.filter(s => s !== model.shape)),
        },
        'tell.sigShape',
      ],
      [
        { ...model, count: model.count + (model.count > 3
          ? -1
          : 1) },
        'tell.sigCount',
      ],
      [
        { ...model, end: (model.end + 1 + int(3)) % 4 },
        'tell.sigEnd',
      ],
      [
        {
          ...model,
          dots: model.dots
            ? model.dots - 1
            : 1,
        },
        'tell.sigDots',
      ],
    ]
    return variants[level < 2
      ? 0
      : 1 + int(level < 4
        ? 2
        : 3)]
  }

  const tells: Record<Tell, (p: Traveller, n: number) => void> = {
    talk: (p, n) => {
      const mood: Mood = n < 2
        ? 'facho'
        : 'subtil'
      if (!p.asks.some(isQuestion))
        p.asks[0] = pick(QUESTION_IDS)
      for (const id of shuffle(p.asks.filter(isQuestion)).slice(0, 2)) {
        const said = answer(id, mood)
        p.answers[id] = said
        p.moods[id] = mood
        p.tells.push({
          key: `tell.${mood}`,
          params: {
            q: question(id),
            a: said,
          },
        })
      }
    },
    // Il ne connaît pas sa fausse identité : né ailleurs, venu pour autre chose.
    story: (p) => {
      p.asks = shuffle([
        'born',
        'why',
        pick(QUESTION_IDS),
      ] as AskId[])
      p.answers = {}
      p.moods = {}
      p.answers.born = cross('born', pick(TOWNS.filter(town => town !== p.born)))
      let other = line('motives')
      while (other.i === p.motive.i && other.key === p.motive.key) other = line('motives')
      p.answers.why = cross('why', other)
      for (const id of p.asks.filter(isQuestion)) {
        p.answers[id] = answer(id, 'ok')
        p.moods[id] = 'ok'
      }
      p.tells.push({
        key: 'tell.story',
        params: { town: p.born, motive: p.motive },
      })
    },
    type: (p) => {
      p.type = pick(Object.keys(TYPE_SHAPE).filter(type => type !== p.mon.type))
      p.tells.push({
        key: 'tell.type',
        params: {
          card: { key: `type.${p.type}` },
          dex: { key: `type.${p.mon.type}` },
        },
      })
      p.marks.push('type')
    },
    sig: (p, n) => {
      const [model, why] = forge(signatureModel(p.mon), n)
      p.signature = drawSignature(model, random)
      p.tells.push({ key: why })
      p.marks.push('sig')
    },
    exp: (p) => {
      p.expires = pick([
        `31/02/${year + 1}`,
        `31/04/${year + 2}`,
        `29/02/${leapYear - 1}`,
        `31/06/${year + 3}`,
        `12/03/${year - 1}`,
        `30/12/${year - 1}`,
        `30/06/${year - 2}`,
      ])
      const late = Number(p.expires.slice(6)) < year
      p.tells.push({
        key: late ? 'tell.expired' : 'tell.noDate',
        params: {
          date: p.expires.slice(0, 5),
          year: p.expires.slice(6),
        },
      })
      p.marks.push('exp')
    },
    head: (p) => {
      p.head = pick([
        'RÉPUBLIQUE DU SCHLAG',
        'RÉPUBLlQUE DU SHLAG',
        'RÉPUBIQUE DU SHLAG',
        'RÉPUBLIQUE DE SHLAG',
        'RÉPUBLIQUE DU SHALG',
        'REPUBLIQUE DU SHLAG',
      ])
      p.tells.push({ key: 'tell.head' })
      p.marks.push('head')
    },
    seal: (p) => {
      p.seal = { flipped: true, points: 5 }
      p.tells.push({ key: 'tell.seal' })
      p.marks.push('seal')
    },
    points: (p) => {
      p.seal = {
        flipped: false,
        points: pick([4, 6]),
      }
      p.tells.push({ key: 'tell.points' })
      p.marks.push('seal')
    },
    mrz: (p) => {
      const name = p.mrz
      const i = 1 + int(name.length - 2)
      p.mrz = pick([name.slice(0, i) + name[i + 1] + name[i] + name.slice(i + 2), name.slice(0, i) + name.slice(i + 1), name.slice(0, i) + name[i] + name.slice(i)])
      if (p.mrz === name)
        p.mrz = name.slice(0, -1)
      p.tells.push({ key: 'tell.mrz' })
      p.marks.push('mrz')
    },
    born: (p) => {
      p.born = pick([
        'Boulle',
        'Pomme',
        'Caca Boudin-les-Bains',
        'Clito City',
        'Émmosuce',
      ])
      p.tells.push({
        key: 'tell.born',
        params: {
          town: p.born,
          towns: TOWNS.join(', '),
        },
      })
      p.marks.push('born')
    },
    level: (p) => {
      p.level = Math.max(1, p.dexLevel - 3 - int(20))
      p.tells.push({
        key: 'tell.level',
        params: {
          tv: {
            key: 'tv',
            i: int(3),
          },
        },
      })
      p.marks.push('level')
    },
    face: (p) => {
      p.mirror = true
      p.tells.push({ key: 'tell.face' })
      p.marks.push('photo')
    },
    color: (p) => {
      p.hue = pick([70, 140, 220, 290])
      p.tells.push({ key: 'tell.color' })
      p.marks.push('photo')
    },
  }

  /** Le voyageur numéro `n` (0 pour le premier) ; les indices s'affinent avec la file. */
  function traveller(n: number): Traveller {
    const mon = mons[draw('mon', mons.length)]
    const bad = random() < 0.5
    const kind: Kind = bad
      ? 'bad'
      : ([
          'plain',
          'plain',
          'piege',
          'milit',
          'milit',
        ] as const)[draw('kind', 5)]
    const born = pick(TOWNS)
    const dexLevel = 25 + int(150)
    const signature = signatureModel(mon)
    const day = String(1 + int(27)).padStart(2, '0')
    const month = String(1 + int(12)).padStart(2, '0')
    const p: Traveller = {
      mon,
      bad,
      kind,
      type: mon.type,
      born,
      motive: line(kind === 'milit'
        ? 'motivesMilit'
        : 'motives'),
      expires: `${day}/${month}/${year + 1 + int(3)}`,
      head: 'RÉPUBLIQUE DU SHLAG',
      seal: { flipped: false, points: 5 },
      signature: drawSignature(signature, random),
      dexSignature: drawSignature(signature, random),
      dexLevel,
      level: dexLevel + int(6),
      mrz: mon.name.toUpperCase(),
      mirror: false,
      hue: 0,
      sign: line('signs'),
      hello: line('hello'),
      asks: shuffle([...QUESTION_IDS, 'born', 'why'] as AskId[]).slice(0, 3),
      answers: {},
      moods: {},
      tells: [],
      marks: [],
    }
    // Un militant ou un faux piège a toujours au moins une question à réponses.
    if (!p.asks.some(isQuestion))
      p.asks[0] = pick(QUESTION_IDS)
    let twist = kind === 'milit'
      ? 2
      : kind === 'piege'
        ? 1 + int(2)
        : 0
    for (const id of p.asks) {
      if (!isQuestion(id)) {
        p.answers[id] = cross(id, id === 'born'
          ? born
          : p.motive)
        continue
      }
      const mood: Mood = twist > 0
        ? (twist--, kind as Mood)
        : 'ok'
      p.answers[id] = answer(id, mood)
      p.moods[id] = mood
      if (mood === 'piege' || mood === 'milit') {
        p.tells.push({
          key: mood === 'piege'
            ? 'tell.trap'
            : 'tell.milit',
          params: {
            q: question(id),
          },
        })
      }
    }
    // Presque périmée mais encore bonne : autre faux piège.
    if (kind === 'piege' && random() < 0.5) {
      p.expires = pick([`01/01/${year + 1}`, `29/02/${leapYear}`, `02/01/${year + 1}`])
      p.tells.push(p.expires.startsWith('29/02')
        ? { key: 'tell.leap' }
        : {
            key: 'tell.stillValid',
            params: { date: p.expires },
          })
    }
    if (bad) {
      // Au début deux indices, puis un seul, et de plus en plus fin.
      const kinds = shuffle([
        ...(n < 3
          ? EASY
          : HARD),
      ]).slice(0, n < 2
        ? 2
        : 1)
      // « story » réécrit les questions : il passe en premier, et remplace « talk ».
      kinds.sort((a, b) => Number(b === 'story') - Number(a === 'story'))
      for (const tell of kinds) {
        if (!(tell === 'talk' && kinds.includes('story')))
          tells[tell](p, n)
      }
    }
    return p
  }

  return { traveller, line }
}
