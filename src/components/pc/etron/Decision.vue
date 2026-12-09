<script setup lang="ts">
import type { DecisionEntry } from '~/stores/etron'
import { etronDecision } from '~/data/etronDecisions'
import { roundPrice } from '~/utils/barRound'

/**
 * The text of a mail or message of the market, with the choices it offers.
 * Once answered, it shows the reply, what happened, and what it changed.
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
const nf = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 0 }))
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
        {{ t(option.label) }}
      </UiButton>
    </div>
    <template v-else>
      <p class="self-end rounded-xl bg-teal-600 px-3 py-1.5 text-white">
        {{ choice ? t(choice.label) : '' }}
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
