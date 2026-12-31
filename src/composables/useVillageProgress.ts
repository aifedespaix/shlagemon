import type { SavageZone, VillageZone } from '~/type'
import { getArenaByZoneId } from '~/data/arenas'
import { hasBar } from '~/data/bar/bars'
import { PC_GAME_LEVELS, villageGames } from '~/data/pc/games'
import { FIGHTS_BEFORE_KING } from '~/stores/zoneProgress'

/** One objective of a village, shown in its progress block. */
export interface VillageObjective {
  id: 'king' | 'captures' | 'arena' | 'challenge' | 'miniGame' | 'cybercafe'
  icon: string
  label: string
  value: string
  done: boolean
  /** Progress from 0 to 1. */
  ratio: number
  /** Not reachable yet (the arena challenge needs the badge first). */
  locked?: boolean
}

/**
 * Progress of the player in a village (the current one by default) and its wild zone: king,
 * captures, arena and its challenge, mini-game and the cybercafé games. Only
 * the objectives the village offers are listed.
 */
export function useVillageProgress(target?: MaybeRefOrGetter<VillageZone | null>) {
  const zone = useZoneStore()
  const progress = useZoneProgressStore()
  const dex = useShlagedexStore()
  const mini = useMiniGameStore()
  const pc = usePcGamesStore()
  const { t } = useI18n()
  const k = (key: string) => `composables.useVillageProgress.${key}`

  /** The village given, or the one the player is in. */
  const village = computed(() => target !== undefined
    ? toValue(target)
    : zone.current.type === 'village'
      ? zone.current as VillageZone
      : null)
  const wild = computed(() => {
    const id = village.value?.attachedTo
    return id
      ? zone.zones.find((z): z is SavageZone => z.id === id && z.type === 'sauvage') ?? null
      : null
  })

  const objectives = computed<VillageObjective[]>(() => {
    const v = village.value
    if (!v)
      return []
    const list: VillageObjective[] = []
    const w = wild.value
    if (w && w.hasKing !== false) {
      const beaten = progress.isKingDefeated(w.id)
      const wins = Math.min(FIGHTS_BEFORE_KING, progress.getWins(w.id))
      list.push({
        id: 'king',
        icon: 'i-game-icons:crown',
        label: t(k('king'), {
          zone: t(w.name),
        }),
        value: beaten
          ? t(k('kingBeaten'))
          : wins >= FIGHTS_BEFORE_KING
            ? t(k('kingReady'))
            : t(k('kingWins'), { n: wins, max: FIGHTS_BEFORE_KING }),
        done: beaten,
        ratio: beaten
          ? 1
          : wins / FIGHTS_BEFORE_KING * 0.9,
      })
    }
    const mons = w?.shlagemons ?? []
    if (mons.length) {
      const caught = mons.filter(base => dex.shlagemons.some(mon => mon.base.id === base.id)).length
      list.push({
        id: 'captures',
        icon: 'i-carbon:catalog',
        label: t(k('captures')),
        value: `${caught}/${mons.length}`,
        done: caught === mons.length,
        ratio: caught / mons.length,
      })
    }
    if (getArenaByZoneId(v.id)) {
      const badge = progress.isArenaCompleted(v.id)
      const tier = Math.min(3, progress.getChallengeCleared(v.id))
      list.push({
        id: 'arena',
        icon: 'i-mdi:sword-cross',
        label: t(k('arena')),
        value: badge
          ? t(k('arenaBadge'))
          : t(k('arenaTodo')),
        done: badge,
        ratio: badge ? 1 : 0,
      }, {
        id: 'challenge',
        icon: 'i-game-icons:podium',
        label: t(k('challenge')),
        value: t(k('challengeTier'), { n: tier, max: 3 }),
        done: tier >= 3,
        ratio: tier / 3,
        locked: !badge,
      })
    }
    if (v.pois.minigame) {
      const wins = mini.winsByZone[v.id] ?? 0
      list.push({
        id: 'miniGame',
        icon: 'i-carbon:game-console',
        label: t(k('miniGame')),
        value: wins
          ? t(k('miniGameWins'), wins)
          : t(k('miniGameNever')),
        done: wins > 0,
        ratio: wins > 0
          ? 1
          : 0,
      })
    }
    if (hasBar(v.id)) {
      const games = villageGames[v.id] ?? []
      const total = games.length * PC_GAME_LEVELS.length
      if (total) {
        const won = games.reduce((sum, game) => sum + pc.levelsWon(game), 0)
        list.push({
          id: 'cybercafe',
          icon: 'i-carbon:screen',
          label: t(k('cybercafe')),
          value: t(k('cybercafeLevels'), { n: won, max: total }),
          done: won === total,
          ratio: won / total,
        })
      }
    }
    return list
  })

  const doneCount = computed(() => objectives.value.filter(o => o.done).length)
  /** Overall progress in percent, averaged over the objectives. */
  const percent = computed(() => objectives.value.length
    ? Math.round(objectives.value.reduce((sum, o) => sum + o.ratio, 0) / objectives.value.length * 100)
    : 0)

  return {
    objectives,
    doneCount,
    percent,
    village,
    wild,
  }
}
