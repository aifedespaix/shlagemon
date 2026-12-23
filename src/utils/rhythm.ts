/** Règles du jeu de rythme de la boîte de nuit, sans rien d'affiché. */

export const CLUB_LEVELS = ['easy', 'normal', 'hard'] as const
export type ClubLevel = typeof CLUB_LEVELS[number]

/** Une note : instant (ms), couloir 0-3 (← ↓ ↑ →), durée tenue (ms) éventuelle. */
export type ClubNote = [time: number, lane: number, hold?: number]

export interface ClubTrack {
  readonly id: string
  readonly title: string
  readonly style: string
  /** Teinte des néons pendant le morceau. */
  readonly hue: number
  readonly stars: number
  readonly url: string
  readonly bpm: number
  readonly duration: number
  readonly sections: readonly [name: string, startMs: number][]
  readonly charts: Readonly<Record<ClubLevel, readonly ClubNote[]>>
}

export type Judgement = 'perfect' | 'good' | 'ok' | 'miss'
export type ClubRank = 'S' | 'A' | 'B' | 'C' | 'D'
export const CLUB_RANKS: readonly ClubRank[] = ['D', 'C', 'B', 'A', 'S']

/** Écart toléré (ms) de part et d'autre de la note. */
export const WINDOWS = { perfect: 55, good: 105, ok: 160 } as const
const LEVEL_SLACK: Record<ClubLevel, number> = { easy: 1.2, normal: 1, hard: 0.9 }
const WEIGHT: Record<Judgement, number> = {
  perfect: 1,
  good: 0.7,
  ok: 0.4,
  miss: 0,
}
const POINTS = 100
/** Une tenue lâchée à moins de ce délai de sa fin compte comme tenue jusqu'au bout. */
export const HOLD_GRACE_MS = 140

export function judge(deltaMs: number, level: ClubLevel): Judgement | null {
  const d = Math.abs(deltaMs) / LEVEL_SLACK[level]
  if (d <= WINDOWS.perfect)
    return 'perfect'
  if (d <= WINDOWS.good)
    return 'good'
  return d <= WINDOWS.ok
    ? 'ok'
    : null
}

export function missAfter(level: ClubLevel): number {
  return WINDOWS.ok * LEVEL_SLACK[level]
}

export function comboMultiplier(combo: number): number {
  return Math.min(4, 1 + Math.floor(combo / 16))
}

export function rankOf(accuracy: number): ClubRank {
  if (accuracy >= 0.92)
    return 'S'
  if (accuracy >= 0.8)
    return 'A'
  if (accuracy >= 0.65)
    return 'B'
  return accuracy >= 0.45
    ? 'C'
    : 'D'
}

export function rankAtLeast(rank: ClubRank, min: ClubRank): boolean {
  return CLUB_RANKS.indexOf(rank) >= CLUB_RANKS.indexOf(min)
}

export type NoteState = 'wait' | 'held' | 'hit' | 'missed'

export interface LiveNote {
  readonly time: number
  readonly lane: number
  readonly hold: number
  state: NoteState
}

export interface ClubSummary {
  score: number
  accuracy: number
  rank: ClubRank
  maxCombo: number
  fullCombo: boolean
  counts: Record<Judgement, number>
}

/** Une partie : les notes, le score, le combo et l'ambiance de la salle. */
export class RhythmRun {
  readonly notes: LiveNote[]
  score = 0
  combo = 0
  maxCombo = 0
  /** Ambiance de la salle, de 0 à 1. */
  hype = 0.35
  readonly counts: Record<Judgement, number> = { perfect: 0, good: 0, ok: 0, miss: 0 }
  private earned = 0
  private readonly total: number
  private first = 0

  constructor(chart: readonly ClubNote[], readonly level: ClubLevel) {
    this.notes = chart.map(([time, lane, hold]) => ({
      time,
      lane,
      hold: hold ?? 0,
      state: 'wait',
    }))
    this.total = this.notes.reduce((n, note) => n + (note.hold
      ? 2
      : 1), 0)
  }

  private count(judgement: Judgement) {
    this.counts[judgement]++
    this.earned += WEIGHT[judgement]
    if (judgement === 'miss') {
      this.combo = 0
      this.hype = Math.max(0, this.hype - 0.07)
      return
    }
    this.combo++
    this.maxCombo = Math.max(this.maxCombo, this.combo)
    this.score += Math.round(POINTS * WEIGHT[judgement]) * comboMultiplier(this.combo)
    this.hype = Math.min(1, this.hype + (judgement === 'perfect'
      ? 0.022
      : judgement === 'good'
        ? 0.012
        : 0))
  }

  /** Appui sur un couloir : note la plus proche, ou `null` si l'appui ne vise rien. */
  press(lane: number, now: number): { note: LiveNote, judgement: Judgement } | null {
    let best: LiveNote | null = null
    for (let i = this.first; i < this.notes.length; i++) {
      const note = this.notes[i]
      if (note.time - now > missAfter(this.level))
        break
      if (note.lane === lane && note.state === 'wait' && judge(note.time - now, this.level)
        && (!best || Math.abs(note.time - now) < Math.abs(best.time - now))) {
        best = note
      }
    }
    if (!best)
      return null
    const judgement = judge(best.time - now, this.level)!
    best.state = best.hold
      ? 'held'
      : 'hit'
    this.count(judgement)
    return { note: best, judgement }
  }

  /** Relâche d'un couloir : juge la fin d'une note tenue. */
  release(lane: number, now: number): Judgement | null {
    const note = this.notes.find(n => n.state === 'held' && n.lane === lane)
    if (!note)
      return null
    return this.endHold(note, now >= note.time + note.hold - HOLD_GRACE_MS)
  }

  private endHold(note: LiveNote, complete: boolean): Judgement {
    note.state = complete
      ? 'hit'
      : 'missed'
    const judgement = complete
      ? 'perfect'
      : 'miss'
    this.count(judgement)
    return judgement
  }

  /** Passe les notes laissées filer et clôt les tenues terminées. */
  update(now: number): Judgement | null {
    let last: Judgement | null = null
    for (let i = this.first; i < this.notes.length; i++) {
      const note = this.notes[i]
      if (note.time > now)
        break
      if (note.state === 'wait' && now - note.time > missAfter(this.level)) {
        note.state = 'missed'
        this.count('miss')
        last = 'miss'
      }
      else if (note.state === 'held' && now >= note.time + note.hold) {
        last = this.endHold(note, true)
      }
    }
    while (this.first < this.notes.length && ['hit', 'missed'].includes(this.notes[this.first].state))
      this.first++
    return last
  }

  /** Index de la première note encore en jeu (pour l'affichage). */
  get cursor(): number {
    return this.first
  }

  summary(): ClubSummary {
    const accuracy = this.total
      ? this.earned / this.total
      : 0
    return {
      score: this.score,
      accuracy,
      rank: rankOf(accuracy),
      maxCombo: this.maxCombo,
      fullCombo: this.counts.miss === 0 && this.total > 0,
      counts: { ...this.counts },
    }
  }
}

/** Danses payées plein pot chaque jour ; ensuite le patron devient radin. */
export const FULL_TIPS_PER_DAY = 5
const RANK_WINS: Record<ClubRank, number> = { D: 0, C: 1, B: 3, A: 6, S: 10 }
const LEVEL_TIP: Record<ClubLevel, number> = { easy: 0.6, normal: 1, hard: 1.6 }
/** Bonus de pourboire par verre dans le sang. */
export const DRUNK_TIP_STEP = 0.2

/**
 * Pourboire d'une danse, compté en « victoires » de la meilleure zone pour
 * rester intéressant à tout niveau.
 *
 * @param winValue - Gain d'une victoire dans la plus haute zone débloquée.
 */
export function clubTip(winValue: number, rank: ClubRank, level: ClubLevel, drunkLevel: number, paidToday: number): number {
  const generosity = paidToday < FULL_TIPS_PER_DAY
    ? 1
    : 0.2
  return Math.ceil(winValue * RANK_WINS[rank] * LEVEL_TIP[level] * (1 + DRUNK_TIP_STEP * drunkLevel) * generosity)
}
