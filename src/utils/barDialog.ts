import type { BarConversation, BarLine } from '~/type/bar'
import type { Character } from '~/type/character'
import type { DialogNode } from '~/type/dialog'

/** Labels of the navigation buttons of a bar talk, already translated. */
export interface BarDialogLabels {
  /** Moves to the next line. */
  readonly next: string
  /** Ends the talk and goes back to the counter. */
  readonly leave: string
}

/**
 * Turn a bar conversation into a dialog tree for `DialogBox`.
 *
 * Lines follow each other with a "next" button. When the conversation offers
 * choices, they replace the "next" button of the last line and each leads to
 * its own reply. The final line of every branch ends the talk with `onFinish`.
 *
 * @param conversation - Talk to convert.
 * @param patron - Character the player talks to, speaker by default.
 * @param translate - Translates the i18n keys of the conversation.
 * @param labels - Navigation labels.
 * @param onFinish - Called when the player ends the talk.
 */
export function buildBarDialog(
  conversation: BarConversation,
  patron: Character,
  translate: (key: string, params?: Readonly<Record<string, string | number>>) => string,
  labels: BarDialogLabels,
  onFinish: () => void,
): DialogNode[] {
  const nodes: DialogNode[] = []

  function addBranch(prefix: string, lines: readonly BarLine[], last: () => DialogNode['responses']): void {
    lines.forEach((line, index) => {
      const isLast = index === lines.length - 1
      const speaker = line.speaker && line.speaker.id !== patron.id
        ? line.speaker
        : undefined
      nodes.push({
        id: `${prefix}${index}`,
        text: translate(line.text, line.params),
        ...(speaker
          ? { speaker }
          : {}),
        responses: isLast
          ? last()
          : [
              { label: labels.next, nextId: `${prefix}${index + 1}`, type: 'primary' },
            ],
      })
    })
  }

  const finish = (): DialogNode['responses'] => [
    { label: labels.leave, type: 'valid', action: onFinish },
  ]
  const choices = conversation.choices ?? []

  addBranch('line', conversation.lines, () => choices.length
    ? choices.map((choice, index) => ({
        label: translate(choice.label),
        nextId: `choice${index}-0`,
        type: index === 0
          ? 'primary'
          : 'default',
      }))
    : finish())

  choices.forEach((choice, index) => addBranch(`choice${index}-`, choice.reply, finish))

  return nodes
}
