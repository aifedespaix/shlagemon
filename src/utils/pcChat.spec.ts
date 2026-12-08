import type { BarConversation, BarGossip } from '~/type/bar'
import { describe, expect, it } from 'vitest'
import { balkanaille, despoivrieu } from '~/data/bar/regulars'
import { conversationMessages, groupMessages, sameDay } from './pcChat'

const conversation: BarConversation = {
  id: 'talk',
  lines: [
    { text: 'hello' },
    { text: 'aside', speaker: despoivrieu },
  ],
  choices: [
    {
      label: 'yes',
      reply: [
        { text: 'great' },
      ],
    },
    {
      label: 'no',
      reply: [
        { text: 'too bad' },
      ],
    },
  ],
}

describe('conversationMessages', () => {
  it('stamps the lines with the delivery time and tells who speaks', () => {
    const messages = conversationMessages(conversation, balkanaille, 100)
    expect(messages.map(m => [m.kind, m.text, m.at])).toEqual([
      ['contact', 'hello', 100],
      ['other', 'aside', 100],
    ])
  })

  it('adds the reply and its answer at the time the player sent it', () => {
    const messages = conversationMessages(conversation, balkanaille, 100, { choice: 1, at: 500 })
    expect(messages.slice(2).map(m => [m.kind, m.text, m.at])).toEqual([
      ['player', 'no', 500],
      ['contact', 'too bad', 500],
    ])
    expect(new Set(messages.map(m => m.key)).size).toBe(messages.length)
  })
})

describe('groupMessages', () => {
  const gossip: BarGossip = {
    id: 'g1',
    villages: 'all',
    lines: [
      { text: 'rumour', speaker: despoivrieu },
    ],
  }

  it('announces each round, then its gossip or the owner apology', () => {
    const messages = groupMessages(
      [
        { at: 1, gossip: 'g1' },
        { at: 2, gossip: null },
      ],
      [gossip],
      balkanaille,
      'empty',
      'round',
    )
    expect(messages.map(m => [m.kind, m.text])).toEqual([
      ['system', 'round'],
      ['other', 'rumour'],
      ['system', 'round'],
      ['other', 'empty'],
    ])
    expect(messages[3].speaker).toBe(balkanaille)
  })
})

describe('sameDay', () => {
  it('compares calendar days', () => {
    const morning = new Date(2026, 11, 8, 8).getTime()
    expect(sameDay(morning, new Date(2026, 11, 8, 23).getTime())).toBe(true)
    expect(sameDay(morning, new Date(2026, 11, 9, 0).getTime())).toBe(false)
  })
})
