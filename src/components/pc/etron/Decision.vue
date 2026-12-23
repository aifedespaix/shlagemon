<script setup lang="ts">
import type { DecisionChoice } from '~/data/etronDecisions'
import type { DecisionEntry } from '~/stores/etron'
import { choiceTrend, etronDecision } from '~/data/etronDecisions'
import { roundPrice } from '~/utils/barRound'
import { formatCompact } from '~/utils/formatCompact'

/**
 * The text of a mail or message of the market, with the choices it offers.
 * Once answered, it says what the player did, what happened and what it changed.
 */
const props = defineProps<{ entry: DecisionEntry }>()

const { t, locale } = useI18n()
const market = useEtronStore()
const wildLevel = useWildLevelStore()

const def = computed(() => etronDecision(props.entry.id))
const answered = computed(() => props.entry.choice !== undefined)
const choice = computed(() => answered.value ? def.value?.choices[props.entry.choice!] : undefined)
const outcome = computed(() => choice.value?.outcomes[props.entry.outcome ?? 0])

const roundUnit = computed(() => roundPrice(wildLevel.highestWildLevel))
const nf = computed(() => ({
  format: (n: number) => formatCompact(n, locale.value),
}))
const effects = computed(() => {
  const o = outcome.value
  if (!o)
    return []
  const list: { text: string, tone: 'up' | 'down' | 'neutral' }[] = []
  if (o.event) {
    list.push({
      text: t(`components.pc.etron.Decision.${o.event.sign > 0
        ? 'marketUp'
        : 'marketDown'}`),
      tone: o.event.sign > 0
        ? 'up'
        : 'down',
    })
  }
  if (o.rounds) {
    const unit = roundUnit.value
    const amount = Math.abs(o.rounds) * unit
    list.push({
      text: `${o.rounds > 0
        ? '+'
        : '−'}${nf.value.format(amount)} SD`,
      tone: o.rounds > 0
        ? 'up'
        : 'down',
    })
  }
  if (o.shares) {
    list.push({
      text: t('components.pc.etron.Decision.shares', { n: o.shares }, o.shares),
      tone: 'up',
    })
  }
  return list
})

/**
 * What a choice announces before the click: a question mark until it has been
 * tried, then the market's direction. The colour says what it means for the
 * player's position: good with shares in a rise, bad in a fall, neutral
 * without shares.
 */
function hint(option: DecisionChoice) {
  if (!market.knownChoices.includes(option.label)) {
    return {
      glyph: '?',
      label: t('components.pc.etron.Decision.hintUnknown'),
      cls: 'text-gray-500 dark:text-gray-400',
    }
  }
  const trend = choiceTrend(option)
  if (trend === 0) {
    return {
      glyph: '—',
      label: t('components.pc.etron.Decision.hintFlat'),
      cls: 'text-gray-500 dark:text-gray-400',
    }
  }
  const good = market.shares > 0
    ? trend > 0
    : null
  return {
    glyph: trend > 0
      ? '▲'
      : '▼',
    label: t(trend > 0
      ? 'components.pc.etron.Decision.hintUp'
      : 'components.pc.etron.Decision.hintDown'),
    cls: good === null
      ? 'text-gray-600 dark:text-gray-300'
      : good ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400',
  }
}

function answer(index: number) {
  market.answer(props.entry.id, index)
}
</script>

<template>
  <div v-if="def" class="flex flex-col gap-3 text-sm leading-relaxed">
    <p>{{ t(def.body) }}</p>
    <div v-if="!answered" class="flex flex-col gap-2" role="group" :aria-label="t('components.pc.etron.Decision.choices')">
      <UiButton
        v-for="(option, index) in def.choices"
        :key="option.label"
        native-type="button"
        class="justify-start text-left"
        @click="answer(index)"
      >
        <span class="flex-1">{{ t(option.label) }}</span>
        <span v-tooltip="hint(option).label" class="ml-2 shrink-0 text-sm font-bold font-mono" :class="hint(option).cls" :aria-label="hint(option).label">{{ hint(option).glyph }}</span>
      </UiButton>
    </div>
    <template v-else>
      <!-- A statement, not a pill: a filled bubble read as a button still to press. -->
      <p v-if="choice" class="flex items-center gap-2 border-t border-gray-200 pt-3 font-semibold dark:border-gray-700">
        <span class="i-carbon:checkmark-filled h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
        {{ t(`${choice.label}d`) }}
      </p>
      <p v-if="outcome" class="border border-gray-200 rounded-lg bg-gray-50 p-2.5 dark:border-gray-700 dark:bg-gray-900" role="status">
        {{ t(outcome.result) }}
      </p>
      <ul v-if="effects.length" class="flex flex-wrap gap-1.5">
        <li
          v-for="effect in effects"
          :key="effect.text"
          class="rounded-md px-2 py-0.5 text-xs font-semibold font-mono"
          :class="effect.tone === 'up' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : effect.tone === 'down' ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' : 'bg-gray-100 dark:bg-gray-800'"
        >
          {{ effect.text }}
        </li>
      </ul>
    </template>
  </div>
</template>
