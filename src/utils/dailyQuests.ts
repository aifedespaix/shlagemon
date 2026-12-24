/**
 * Quêtes du jour : trois gestes tirés parmi les activités déjà ouvertes. Aucune
 * ne demande un niveau, une rareté ou une espèce précise : elles restent
 * faisables pendant l'anomalie, où les ennemis sont tirés au hasard.
 */
export const DAILY_COUNT = 3

export type DailyKey
  = | 'type' | 'zone' | 'rematch' | 'trainer' | 'capture'
    | 'arena' | 'hatch' | 'rest'
    | 'villagegame' | 'pcgame' | 'blackjack'
    | 'expedition' | 'purs'

export type DailyFamily = 'combat' | 'arena' | 'egg' | 'place' | 'leisure' | 'endgame'

export interface DailyQuest {
  key: DailyKey
  /** Type de Shlagémon, type d'œuf ou zone, selon la quête. */
  param?: string
  goal: number
  value: number
  claimed?: boolean
}

export interface DailyState {
  day: string
  quests: DailyQuest[]
  /** Un seul échange de quête par jour. */
  rerolled: boolean
  bonusClaimed: boolean
}

/** Ce qui est ouvert au joueur au moment du tirage. */
export interface DailyContext {
  /** Types présents dans les zones sauvages accessibles. */
  types: string[]
  zones: string[]
  /** Zones accessibles dont le roi a déjà été vaincu. */
  beaten?: string[]
  anomaly: boolean
  arena: boolean
  hatch: boolean
  /** Types d'œufs déjà en réserve. */
  eggTypes: string[]
  inn: boolean
  villageGame: boolean
  pcGame: boolean
  casino: boolean
  expedition: boolean
}

export type DailySignal
  = | { kind: 'win', zone: string, types: string[] }
    | { kind: 'rematch', zone: string }
    | { kind: 'hatch', type: string }
    | { kind: 'purs', n: number }
    | { kind: 'trainer' | 'capture' | 'arena' | 'rest' | 'villagegame' | 'pcgame' | 'blackjack' | 'expedition' }

interface Template {
  family: DailyFamily
  goal: (ctx: DailyContext) => number
  /** Paramètres possibles ; liste vide = quête indisponible. */
  params: (ctx: DailyContext) => (string | undefined)[]
}

function when(open: boolean) {
  return open
    ? [undefined]
    : []
}
const fixed = (n: number) => () => n

export const dailyTemplates: Record<DailyKey, Template> = {
  type: {
    family: 'combat',
    goal: fixed(30),
    params: c => c.types,
  },
  zone: {
    family: 'combat',
    goal: fixed(15),
    params: c => c.zones,
  },
  rematch: {
    family: 'combat',
    goal: fixed(1),
    params: c => c.beaten ?? [],
  },
  trainer: {
    family: 'combat',
    goal: fixed(3),
    params: c => when(c.zones.length > 0),
  },
  capture: {
    family: 'combat',
    goal: c => c.anomaly ? 20 : 5,
    params: c => when(c.zones.length > 0),
  },
  arena: {
    family: 'arena',
    goal: fixed(1),
    params: c => when(c.arena),
  },
  // Le type n'est demandé que si l'œuf est déjà là.
  hatch: {
    family: 'egg',
    goal: fixed(1),
    params: c => !c.hatch
      ? []
      : c.eggTypes.length
        ? c.eggTypes
        : [undefined],
  },
  rest: {
    family: 'place',
    goal: fixed(1),
    params: c => when(c.inn),
  },
  villagegame: {
    family: 'leisure',
    goal: fixed(1),
    params: c => when(c.villageGame),
  },
  pcgame: {
    family: 'leisure',
    goal: fixed(1),
    params: c => when(c.pcGame),
  },
  blackjack: {
    family: 'leisure',
    goal: fixed(5),
    params: c => when(c.casino),
  },
  expedition: {
    family: 'endgame',
    goal: fixed(1),
    params: c => when(c.anomaly && c.expedition),
  },
  purs: {
    family: 'endgame',
    goal: fixed(200),
    params: c => when(c.anomaly),
  },
}

function pick<T>(list: readonly T[], random: () => number): T {
  return list[Math.floor(random() * list.length)]
}

function make(key: DailyKey, ctx: DailyContext, random: () => number): DailyQuest {
  const template = dailyTemplates[key]
  const param = pick(template.params(ctx), random)
  return {
    key,
    goal: template.goal(ctx),
    value: 0,
    ...(param
      ? { param }
      : {}),
  }
}

function available(ctx: DailyContext): DailyKey[] {
  return (Object.keys(dailyTemplates) as DailyKey[]).filter(k => dailyTemplates[k].params(ctx).length)
}

/** Trois quêtes différentes : un combat, puis d'autres familles tant qu'il en reste. */
export function drawDaily(ctx: DailyContext, random: () => number = Math.random): DailyQuest[] {
  const open = available(ctx)
  const keys: DailyKey[] = []
  const take = (from: DailyKey[]) => {
    if (from.length)
      keys.push(pick(from, random))
  }
  take(open.filter(k => dailyTemplates[k].family === 'combat'))
  while (keys.length < DAILY_COUNT) {
    const rest = open.filter(k => !keys.includes(k))
    if (!rest.length)
      break
    const families = keys.map(k => dailyTemplates[k].family)
    const fresh = rest.filter(k => !families.includes(dailyTemplates[k].family))
    const from = fresh.length ? fresh : rest
    // La famille d'abord, pour qu'une famille à trois quêtes ne sorte pas trois fois plus.
    const family = pick([
      ...new Set(from.map(k => dailyTemplates[k].family)),
    ], random)
    take(from.filter(k => dailyTemplates[k].family === family))
  }
  return keys.map(k => make(k, ctx, random))
}

/** La quête qui remplace celle qu'on refuse, ou `null` s'il n'y a rien d'autre. */
export function drawReplacement(current: readonly DailyQuest[], ctx: DailyContext, random: () => number = Math.random): DailyQuest | null {
  const rest = available(ctx).filter(k => !current.some(q => q.key === k))
  return rest.length
    ? make(pick(rest, random), ctx, random)
    : null
}

function gain(quest: DailyQuest, signal: DailySignal): number {
  if (signal.kind === 'win') {
    if (quest.key === 'zone')
      return Number(quest.param === signal.zone)
    return Number(quest.key === 'type' && signal.types.includes(quest.param ?? ''))
  }
  if (signal.kind !== quest.key)
    return 0
  if (signal.kind === 'rematch')
    return Number(quest.param === signal.zone)
  if (signal.kind === 'hatch')
    return Number(!quest.param || quest.param === signal.type)
  return signal.kind === 'purs'
    ? signal.n
    : 1
}

/** Les quêtes après un geste, ou `null` si aucune n'avance. */
export function advanceDaily(quests: readonly DailyQuest[], signal: DailySignal): DailyQuest[] | null {
  let moved = false
  const next = quests.map((q) => {
    const n = gain(q, signal)
    if (!n || q.value >= q.goal)
      return q
    moved = true
    return {
      ...q,
      value: Math.min(q.goal, q.value + n),
    }
  })
  return moved ? next : null
}

export const dailyDone = (q: DailyQuest) => q.value >= q.goal

/** Identifiants des récompenses : `daily:0` à `daily:2`, puis `daily:all`. */
export function dailyClaimable(state: DailyState | null): string[] {
  if (!state)
    return []
  const ids = state.quests.flatMap((q, i) => dailyDone(q) && !q.claimed
    ? [`daily:${i}`]
    : [])
  if (!state.bonusClaimed && state.quests.length === DAILY_COUNT && state.quests.every(dailyDone))
    ids.push('daily:all')
  return ids
}
