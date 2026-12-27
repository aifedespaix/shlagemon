import { getActivePinia } from 'pinia'
import { pcGames } from '~/data/pc/games'
/**
 * Valeur suivie par chaque série de `featureSeries`. On lit autant que possible
 * l'état déjà sauvegardé (les exploits passés comptent) ; les gestes sans trace
 * sont comptés par le store des succès (`tallies`).
 */
import { recipes } from '~/data/workbench'
import { drunkLevel } from '~/utils/barRound'
import { rankAtLeast } from '~/utils/rhythm'

interface BarState {
  mailRead: Record<string, boolean>
  mailClaimed: Record<string, boolean>
  answers: Record<string, unknown>
  postLiked: Record<string, boolean>
  drunkUntil: number
}

/** Temps maximal, en secondes, du succès de rapidité au démineur difficile. */
export const MINES_FAST_SECONDS = 180

export function featureAchievementValues(tallies: Record<string, number>): Record<string, () => number> {
  const player = usePlayerStore()
  const progress = useZoneProgressStore()
  const miniGame = useMiniGameStore()
  const factory = useFactoryStore()
  const emmosuce = useEmmosuceStore()
  const casino = useCasinoStore()
  const laboratory = useLaboratoryStore()
  const pcGamesStore = usePcGamesStore()
  const files = usePcFilesStore()
  // Le PC est lu par l'état brut : créer son store ici déclencherait ses
  // livraisons (et le Multi-EXP) au premier succès venu.
  const pinia = getActivePinia()
  const bar = () => (pinia?.state.value.bar ?? {}) as Partial<BarState>
  const music = useMusicLibraryStore()
  const splot = useSplotireichyStore()
  const etron = useEtronStore()
  const slip = useSlipRoadStore()
  const playtime = usePlaytimeStore()
  const club = useNightclubStore()
  const workbench = useWorkbenchStore()

  const truthy = (record: Record<string, unknown>) => Object.values(record).filter(Boolean).length
  const fileCount = (kind: string) => Object.values(files.nodes).filter(n => n.kind === kind).length
  const tally = (key: string) => () => tallies[key] ?? 0

  const values: Record<string, () => number> = {
    badge: () => truthy(player.arenaBadges),
    challenge: () => Object.values(progress.challengeCleared).reduce((sum, n) => sum + n, 0),
    arcade: () => Object.values(miniGame.winsByZone).filter(n => n > 0).length,
    villagewin: () => miniGame.wins,
    implant: () => factory.totalLevels,
    donate: () => emmosuce.donatedItems,
    chips: () => casino.totalWagered,
    wave: () => laboratory.wavesWon,
    asteroids: () => laboratory.asteroidsDestroyed,
    combo: () => laboratory.bestCombo,
    pcwin: () => Object.values(pcGamesStore.wins).reduce((sum, n) => sum + (n ?? 0), 0),
    pclevels: () => Object.keys(pcGamesStore.rewardDay).length,
    // Les performances du Schlagumba et de l'Établi : des succès, jamais des quêtes.
    clubrank: () => Object.values(club.records).filter(r => rankAtLeast(r.rank, 'A')).length,
    clubfc: () => Object.values(club.records).filter(r => r.fullCombo).length,
    clubhard: () => Object.entries(club.records).filter(([key, r]) => key.endsWith(':hard') && rankAtLeast(r.rank, 'B')).length,
    masterwork: () => recipes.filter(r => r.grade && workbench.made[r.result]).length,
    minesfast: () => (pcGamesStore.minesBest.hard ?? Number.POSITIVE_INFINITY) < MINES_FAST_SECONDS
      ? 1
      : 0,
    virus: tally('virus'),
    found: () => usePcSecretsStore().readCount,
    note: () => fileCount('text'),
    draw: () => fileCount('image'),
    folder: () => fileCount('folder'),
    wallpaper: () => files.wallpaper ? 1 : 0,
    mail: () => truthy(bar().mailRead ?? {}),
    attach: () => truthy(bar().mailClaimed ?? {}),
    reply: () => Object.keys(bar().answers ?? {}).length,
    like: () => truthy(bar().postLiked ?? {}),
    listen: () => new Set(music.history.map(h => h.id)).size,
    playlist: () => music.playlists.length,
    playlistcover: () => music.playlists.filter(p => p.cover).length,
    splotsearch: tally('splotsearch'),
    splotsub: () => splot.subscribed ? 1 : 0,
    splotquit: () => splot.unsubscribeAttempts,
    etrc: () => etron.shares,
    slip: () => Math.max(slip.deposits.length, Object.keys(slip.sold).length
      ? 1
      : 0),
    playtime: () => Math.floor(playtime.seconds / 3600),
    plastered: () => drunkLevel(bar().drunkUntil ?? 0, Date.now()),
  }
  for (const id of Object.keys(pcGames) as (keyof typeof pcGames)[])
    values[`pcgame-${id}`] = () => pcGamesStore.levelsWon(id)
  for (const key of [
    'hatch',
    'breed',
    'dojo',
    'couch',
    'rest',
    'burnout',
    'jackpot',
    'blackjack',
    'bjhand',
    'tarot',
    'poker',
    'box',
    'legendbox',
    'expedition',
    'trash',
    'virus',
    'etrcwin',
    'etrcloss',
    'binopen',
    'coward',
    'casinoloss',
    'ballfail',
    'nightowl',
    'craft',
    'fuse',
    'ringup',
    'forge',
    'throw',
    'dance',
    'clubdrink',
  ])
    values[key] = tally(key)
  return values
}
