import type { BarConversation, BarGossip } from '~/type/bar'
import { describe, expect, it } from 'vitest'
import { balkanaille, despoivrieu } from '~/data/bar/regulars'
import { asideMessages, conversationAsides, conversationMessages, groupMessages, sameDay } from './pcChat'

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
      say: 'no, thanks',
      reply: [
        { text: 'too bad' },
      ],
    },
  ],
}

describe('conversationMessages', () => {
  it('keeps only what the contact says, stamped with the delivery time', () => {
    const messages = conversationMessages(conversation, balkanaille, 100)
    expect(messages.map(m => [m.kind, m.text, m.at])).toEqual([
      ['contact', 'hello', 100],
    ])
  })

  it('adds the reply and its answer at the time the player sent it', () => {
    const messages = conversationMessages(conversation, balkanaille, 100, { choice: 1, at: 500 })
    expect(messages.slice(1).map(m => [m.kind, m.text, m.at])).toEqual([
      ['player', 'no, thanks', 500],
      ['contact', 'too bad', 500],
    ])
    expect(new Set(messages.map(m => m.key)).size).toBe(messages.length)
  })
})

describe('asides', () => {
  const withReplyAside: BarConversation = {
    ...conversation,
    choices: [
      {
        label: 'yes',
        reply: [
          { text: 'late aside', speaker: despoivrieu },
        ],
      },
    ],
  }

  it('lists the lines another character says, reply included', () => {
    expect(conversationAsides(conversation, balkanaille).map(l => l.text)).toEqual(['aside'])
    expect(conversationAsides(withReplyAside, balkanaille, { choice: 0, at: 1 }).map(l => l.text)).toEqual(['aside', 'late aside'])
    expect(conversationAsides(withReplyAside, balkanaille).map(l => l.text)).toEqual(['aside'])
  })

  it('opens with a line naming the contact, then the aside, all from the speaker', () => {
    const messages = asideMessages('talk', balkanaille, conversationAsides(conversation, balkanaille), 300, 'about')
    expect(messages.map(m => [m.kind, m.text, m.at, m.speaker?.id])).toEqual([
      [
        'contact',
        'about',
        300,
        despoivrieu.id,
      ],
      [
        'contact',
        'aside',
        300,
        despoivrieu.id,
      ],
    ])
    expect(messages[0].params).toEqual({ name: balkanaille.name })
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
