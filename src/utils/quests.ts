import type { QuestChapter } from '~/type/quest'
import { arcSteps, bookStampId, discoveries, questChapters, savageQuestZones, zoneBooks } from '~/data/quests'
import { questSeries } from '~/data/questSeries'
import { allShlagemons } from '~/data/shlagemons'

/** Tout ce que les conditions de quête lisent dans la sauvegarde. */
export interface QuestFacts {
  kings: Record<string, boolean>
  badges: Record<string, boolean>
  currentZone: string
  /** Espèce possédée -> rareté du meilleur exemplaire. */
  owned: Record<string, number>
  labUnlocked: boolean
  anomaly: boolean
  bossDefeated?: boolean
  croa: boolean
  belt: boolean
  resistance: boolean
  tallies: Record<string, number>
  implants: number
  donated: number
  wagered: number
  pcWins: number
  minigameWins: number
  mails: number
  replies: number
  expeditions: number
  shares: number
  multiExp: boolean
  /** Compteurs lus par les séries de quêtes. */
  stats: Record<string, number>
}

function evolutionsOf(base: (typeof allShlagemons)[number]) {
  return base.evolutions ?? (base.evolution
    ? [base.evolution]
    : [])
}

const byId = Object.fromEntries(allShlagemons.map(m => [m.id, m]))

/** Une espèce et tout ce qu'elle peut devenir : une évolution ne dé-valide rien. */
export function speciesFamily(id: string): string[] {
  const seen = new Set<string>()
  const stack = [id]
  while (stack.length) {
    const current = stack.pop()!
    if (seen.has(current))
      continue
    seen.add(current)
    const base = byId[current]
    if (base)
      stack.push(...evolutionsOf(base).map(e => e.base.id))
  }
  return [...seen]
}

const families = Object.fromEntries(zoneBooks.flatMap(b => b.species).map(id => [
  id,
  speciesFamily(id),
]))
const legendaries = allShlagemons.filter(m => m.speciality === 'legendary').map(m => m.id)

export function ownsSpecies(owned: QuestFacts['owned'], id: string): boolean {
  return (families[id] ?? [id]).some(f => f in owned)
}

/** Identifiants des étapes, tampons et découvertes dont la condition est remplie maintenant. */
export function satisfiedQuests(facts: QuestFacts, kept: Record<string, unknown> = {}): string[] {
  const out: string[] = []
  const add = (id: string, ok: boolean) => {
    if (ok)
      out.push(id)
  }
  const tally = (key: string) => (facts.tallies[key] ?? 0) > 0

  savageQuestZones.forEach(z => add(`king:${z.id}`, !!facts.kings[z.id]))
  for (const arena of [
    'arena20',
    'arena40',
    'arena60',
    'arena80',
  ])
    add(`badge:${arena}`, !!facts.badges[arena])

  // Un village est « vu » quand on y est, ou quand on a battu un roi plus loin.
  const visited = (village: string, after: number) =>
    facts.currentZone === village || savageQuestZones.slice(after).some(z => facts.kings[z.id])
  add('visit:village-veaux-du-gland', visited('village-veaux-du-gland', 2))
  add('visit:village-caca-boudin', visited('village-caca-boudin', 10))

  add('breed', tally('breed'))
  add('dojo', tally('dojo'))
  add('implant', facts.implants > 0)
  add('lab', facts.labUnlocked || facts.anomaly)
  add('legends', facts.anomaly || legendaries.every(id => id in facts.owned))
  add('fulldex', facts.anomaly || Object.keys(facts.owned).length >= allShlagemons.length)
  add('croa', facts.anomaly && facts.croa)
  add('belt', facts.anomaly && facts.belt)
  add('resistance', facts.anomaly && facts.resistance)
  add('finalboss', !!facts.bossDefeated)

  for (const book of zoneBooks) {
    add(bookStampId(book.zone, 'species'), book.species.length > 0 && book.species.every(id => ownsSpecies(facts.owned, id)))
    add(bookStampId(book.zone, 'king'), !!facts.kings[book.zone])
    add(bookStampId(book.zone, 'rarity'), book.species.some(id => (families[id] ?? [id]).some(f => (facts.owned[f] ?? 0) >= 100)))
  }

  const done: Record<string, boolean> = {
    rest: tally('rest-start') || tally('rest'),
    emmosuce: facts.donated > 0,
    pcgame: facts.pcWins > 0,
    mail: facts.mails > 0,
    reply: facts.replies > 0,
    couch: tally('couch'),
    minigame: facts.minigameWins > 0,
    casino: facts.wagered > 0,
    egg: tally('hatch'),
    multiexp: facts.multiExp,
    expedition: facts.expeditions > 0,
    etrc: facts.shares > 0,
  }
  for (const d of discoveries)
    add(d.id, done[d.id.split(':')[1]])

  // Dans une série, une étape ne compte qu'après la précédente.
  for (const series of questSeries) {
    for (const step of series.steps) {
      if (!kept[step.id] && (facts.stats[step.stat] ?? 0) < step.min)
        break
      out.push(step.id)
    }
  }
  return out
}

export function visibleChapters(anomaly: boolean, final = false): QuestChapter[] {
  return questChapters.filter(c => (!c.anomaly || anomaly) && (!c.final || final))
}

export function chapterComplete(chapter: QuestChapter, done: Record<string, unknown>): boolean {
  return chapter.steps.every(s => s.optional || done[s.id])
}

/**
 * Étape à faire maintenant : la première étape obligatoire du premier chapitre
 * inachevé. Un badge passe devant dès que le plafond de capture gêne.
 */
export function currentStep(
  done: Record<string, unknown>,
  anomaly: boolean,
  cap: { level: number, limit: number },
  final = false,
) {
  const chapters = visibleChapters(anomaly, final)
  const last = chapters.find(c => c.final)
  const boss = last?.steps.find(s => !done[s.id])
  if (last && boss)
    return { chapter: last, step: boss }
  if (cap.level >= cap.limit) {
    for (const chapter of chapters) {
      const step = chapter.steps.find(s => s.id.startsWith('badge:') && !done[s.id])
      if (step) {
        // Seulement si le village est à portée : sinon on suit les rois.
        if (step.level <= cap.level)
          return { chapter, step }
        break
      }
    }
  }
  for (const chapter of chapters) {
    const step = chapter.steps.find(s => !s.optional && !done[s.id])
    if (step)
      return { chapter, step }
  }
  return null
}

export function nextArcStep(done: Record<string, unknown>): number {
  const index = arcSteps.findIndex(id => !done[id])
  return index < 0
    ? arcSteps.length
    : index
}
