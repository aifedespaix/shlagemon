import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { APPEAU_STEPS, appeaux } from '../src/data/appeaux'

const read = (file: string) => parse(readFileSync(file, 'utf8'))
const labels = read('src/data/appeaux.i18n.yml')
const quests = read('src/data/questSeries.i18n.yml')
const digits = (text: string) => text.match(/\d+/g) ?? []

/** La même épreuve est écrite à la Palombière et dans le journal des quêtes. */
describe.each(['fr', 'en'])('textes des appeaux (%s)', (lang) => {
  it('annoncent la quantité réellement demandée', () => {
    appeaux.forEach((entry, i) => entry.steps.forEach((step, j) => {
      const label: string = labels[lang][entry.id]?.steps[j + 1] ?? ''
      const hint: string = quests[lang].appeaux.steps[i * APPEAU_STEPS + j + 1].hint
      if (step.counter === 'duel')
        return
      expect(digits(hint), hint).toEqual(digits(label))
      if (step.need > 1)
        expect(digits(label), label).toContain(String(step.need))
    }))
  })
})
