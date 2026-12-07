import type { BarConversation } from '~/type/bar'
import type { Character } from '~/type/character'
import { describe, expect, it, vi } from 'vitest'
import { buildBarDialog } from './barDialog'

const patron: Character = { id: 'patron', name: 'Patron', gender: 'male' }
const other: Character = { id: 'other', name: 'Other', gender: 'female' }
const labels = { next: 'next', leave: 'leave' }
const translate = (key: string) => `t:${key}`

describe('buildBarDialog', () => {
  it('chains the lines and ends the talk on the last one', () => {
    const onFinish = vi.fn()
    const conversation: BarConversation = {
      id: 'talk',
      lines: [
        { text: 'a' },
        { text: 'b', speaker: other },
      ],
    }
    const nodes = buildBarDialog(conversation, patron, translate, labels, onFinish)

    expect(nodes.map(n => n.id)).toEqual(['line0', 'line1'])
    expect(nodes[0].text).toBe('t:a')
    expect(nodes[0].speaker).toBeUndefined()
    expect(nodes[0].responses).toEqual([
      { label: 'next', nextId: 'line1', type: 'primary' },
    ])
    expect(nodes[1].speaker).toBe(other)
    expect(nodes[1].responses).toHaveLength(1)
    expect(nodes[1].responses[0].label).toBe('leave')
    nodes[1].responses[0].action?.()
    expect(onFinish).toHaveBeenCalledOnce()
  })

  it('offers the choices on the last line, each with its own reply', () => {
    const onFinish = vi.fn()
    const conversation: BarConversation = {
      id: 'talk',
      lines: [
        { text: 'a' },
      ],
      choices: [
        {
          label: 'c1',
          reply: [
            { text: 'r1' },
          ],
        },
        {
          label: 'c2',
          reply: [
            { text: 'r2a' },
            { text: 'r2b', speaker: other },
          ],
        },
      ],
    }
    const nodes = buildBarDialog(conversation, patron, translate, labels, onFinish)
    const byId = Object.fromEntries(nodes.map(n => [n.id, n]))

    expect(byId.line0.responses.map(r => [r.label, r.nextId])).toEqual([
      ['t:c1', 'choice0-0'],
      ['t:c2', 'choice1-0'],
    ])
    expect(byId['choice0-0'].responses[0].label).toBe('leave')
    expect(byId['choice1-0'].responses[0].nextId).toBe('choice1-1')
    expect(byId['choice1-1'].speaker).toBe(other)
    byId['choice1-1'].responses[0].action?.()
    expect(onFinish).toHaveBeenCalledOnce()
  })

  it('does not mark the patron as a different speaker', () => {
    const nodes = buildBarDialog(
      {
        id: 'talk',
        lines: [
          { text: 'a', speaker: patron },
        ],
      },
      patron,
      translate,
      labels,
      () => {},
    )
    expect(nodes[0].speaker).toBeUndefined()
  })
})
