import type { QuestFacts } from '../src/utils/quests'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { arcSteps, questChapters, savageQuestZones, zoneBooks } from '../src/data/quests'
import { questSeries } from '../src/data/questSeries'
import { useQuestsStore } from '../src/stores/quests'
import { chapterComplete, currentStep, ownsSpecies, satisfiedQuests, speciesFamily, visibleChapters } from '../src/utils/quests'
import { applySave } from '../src/utils/save-code'

function facts(over: Partial<QuestFacts> = {}): QuestFacts {
  return {
    kings: {},
    badges: {},
    currentZone: 'plaine-kekette',
    owned: {},
    labUnlocked: false,
    anomaly: false,
    croa: false,
    belt: false,
    resistance: false,
    tallies: {},
    implants: 0,
    donated: 0,
    wagered: 0,
    pcWins: 0,
    minigameWins: 0,
    mails: 0,
    replies: 0,
    expeditions: 0,
    shares: 0,
    multiExp: false,
    stats: {},
    ...over,
  }
}

describe('quests', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('covers the twenty kings once, in order', () => {
    const kings = questChapters.flatMap(c => c.steps).filter(s => s.id.startsWith('king:'))
    expect(kings.map(s => s.id)).toEqual(savageQuestZones.map(z => `king:${z.id}`))
    expect(kings).toHaveLength(20)
  })

  it('validates nothing on a new game', () => {
    expect(satisfiedQuests(facts())).toEqual([])
  })

  it('keeps a zone species once it has evolved', () => {
    const species = zoneBooks.flatMap(b => b.species).find(id => speciesFamily(id).length > 1)!
    const evolved = speciesFamily(species)[1]
    expect(ownsSpecies({ [evolved]: 1 }, species)).toBe(true)
  })

  it('hides the anomaly chapter and its steps before the anomaly', () => {
    expect(visibleChapters(false).some(c => c.anomaly)).toBe(false)
    expect(satisfiedQuests(facts({ croa: true, belt: true }))).not.toContain('croa')
  })

  it('does not let an optional step block a chapter', () => {
    const chapter = questChapters[0]
    const done = Object.fromEntries(chapter.steps.filter(s => !s.optional).map(s => [s.id, true]))
    expect(chapterComplete(chapter, done)).toBe(true)
  })

  it('puts the badge first when the capture cap is reached', () => {
    const done = Object.fromEntries(savageQuestZones.slice(0, 8).map(z => [`king:${z.id}`, true]))
    expect(currentStep(done, false, { level: 40, limit: 19 })?.step.id).toBe('badge:arena20')
    expect(currentStep({}, false, { level: 3, limit: 19 })?.step.id).toBe('king:plaine-kekette')
  })

  it('runs a series in order and keeps what is done', () => {
    const [first, second] = questSeries[0].steps
    expect(satisfiedQuests(facts({
      stats: { [second.stat]: 99 },
    }))).not.toContain(second.id)
    const stats = { [first.stat]: first.min, [second.stat]: second.min }
    expect(satisfiedQuests(facts({ stats }))).toEqual([first.id, second.id])
    expect(satisfiedQuests(facts(), { [first.id]: true })).toContain(first.id)
  })

  it('validates the inn discovery as soon as one is put to bed, even woken early', () => {
    const store = useQuestsStore()
    store.note('rest')
    expect(store.done['discover:rest']).toBe(true)
  })

  it('records once and runs the arc in order', () => {
    const store = useQuestsStore()
    expect(store.record(['lab', 'lab'])).toContain('lab')
    expect(store.record(['lab'])).toEqual([])
    store.note('buy')
    expect(store.done[arcSteps[1]]).toBeUndefined()
    store.note('rest')
    store.note('buy')
    store.chooseArcSide('caillou', '2026-12-22')
    expect(store.done[arcSteps[2]]).toBe(true)
    store.reset()
    expect(store.done).toEqual({})
    expect(store.initialised).toBe(false)
  })

  it('drops the current quests when an older save is imported', () => {
    window.localStorage.setItem('quests', '{"initialised":true}')
    applySave({ game: {} })
    expect(window.localStorage.getItem('quests')).toBeNull()
  })
})

describe('épreuve finale', () => {
  it('reste invisible avant son annonce', () => {
    expect(visibleChapters(true).some(c => c.final)).toBe(false)
    expect(visibleChapters(true, true).at(-1)?.id).toBe('epreuve')
  })

  it('passe devant les quêtes en retard, puis s’efface une fois gagnée', () => {
    const cap = { level: 200, limit: 200 }
    expect(currentStep({}, true, cap, true)?.step.id).toBe('finalboss')
    expect(currentStep({ finalboss: true }, true, cap, true)?.step.id).not.toBe('finalboss')
  })
})
