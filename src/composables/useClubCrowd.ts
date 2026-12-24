import { allShlagemons } from '~/data/shlagemons'

/**
 * Les personnages qui sortent danser. Uniquement des adultes : les portraits
 * d'allure juvénile ou mal placés en boîte restent dehors.
 */
export const CLUB_REGULARS = [
  'afida-tourments',
  'alice-cordonbleu',
  'androu-tarte',
  'bernard-tapi-vert',
  'bouba',
  'caillou',
  'charles-manoir',
  'donald-trompe',
  'elisabeth-borgne',
  'elizabeth-homeless',
  'eric-zemmerde',
  'etron-muscle',
  'francois-filou',
  'gerard-despoivrieu',
  'glandhi',
  'jk-ralwing',
  'jordan-bavardella',
  'magalie-bredouille',
  'marcon',
  'marine-lahaine',
  'monique-cerisier',
  'nadine-moranus',
  'pascal-proute',
  'patrick-balkanusse',
  'picassos',
  'siphanus',
  'thais-descufion',
  'vladimir-putain',
] as const

export interface ClubDancer {
  id: string
  shiny: boolean
}

/** La salle du moment : partagée par le bar, la danse et les résultats, jamais sauvegardée. */
const crowd = shallowRef<{ dancers: ClubDancer[], guests: string[], seed: number }>({
  dancers: [],
  guests: [],
  seed: 0,
})

function pick<T>(pool: readonly T[], count: number): T[] {
  const left = [...pool]
  const out: T[] = []
  while (out.length < count && left.length)
    out.push(left.splice(Math.floor(Math.random() * left.length), 1)[0])
  return out
}

export function useClubCrowd() {
  const dex = useShlagedexStore()

  /** Nouvelle tournée de danseurs : ceux de l'équipe d'abord, des inconnus si elle est petite. */
  function reshuffle() {
    const main = dex.activeShlagemon?.base.id
    const previous = new Set(crowd.value.dancers.map(d => d.id))
    const pool = new Map<string, ClubDancer>()
    for (const mon of dex.shlagemons)
      pool.set(mon.base.id, { id: mon.base.id, shiny: !!mon.isShiny })
    if (pool.size < 12) {
      for (const base of pick(allShlagemons, 12 - pool.size)) {
        if (!pool.has(base.id))
          pool.set(base.id, { id: base.id, shiny: false })
      }
    }
    if (main)
      pool.delete(main)
    const all = [
      ...pool.values(),
    ]
    const fresh = all.filter(d => !previous.has(d.id))
    crowd.value = {
      dancers: pick(fresh.length >= 4
        ? fresh
        : all, 4),
      guests: pick(CLUB_REGULARS.filter(id => !crowd.value.guests.includes(id)), 4),
      seed: Math.floor(Math.random() * 1000),
    }
  }

  return { crowd, reshuffle }
}
