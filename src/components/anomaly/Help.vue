<script setup lang="ts">
import { ANOMALY_MAX_LEVEL, ANOMALY_MAX_RARITY } from '~/constants/progression'
import { allShlagemons } from '~/data/shlagemons'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { fachHourType } from '~/utils/fachHour'

/**
 * Bouton de l'en-tête pendant l'anomalie : ouvre ses règles et son objectif, et
 * permet de revoir la cinématique d'annonce. Ne dit rien de la suite du jeu.
 */
defineProps<{
  /** Affiche l'avancement du défi à côté du virus (grand écran). */
  count?: boolean
}>()

const anomaly = useAnomalyStore()
const dex = useShlagedexStore()
const arena = useArenaStore()
const panel = useMainPanelStore()
const resistance = useResistanceStore()
const { t } = useI18n()

const open = ref(false)
const fachType = ref(fachHourType())

const total = allShlagemons.length
const maxed = computed(() => dex.shlagemons.filter(m => m.lvl >= ANOMALY_MAX_LEVEL && m.rarity >= ANOMALY_MAX_RARITY).length)

/** Un combat de dresseur ou d'arène serait perdu en le coupant : on attend la fin. */
const busy = computed(() => arena.inBattle || panel.current === 'trainerBattle' || panel.current === 'arena')

const rules = [
  { id: 'caps', icon: 'i-carbon-arrow-up' },
  { id: 'wild', icon: 'i-carbon-fire' },
  { id: 'capture', icon: 'i-carbon-locked' },
  { id: 'shlagpur', icon: 'i-carbon-currency' },
  { id: 'resistance', icon: 'i-carbon-flag' },
] as const

const extras = [
  { id: 'fach', icon: 'i-carbon-time' },
  { id: 'ambush', icon: 'i-carbon-warning-alt' },
  { id: 'ultra', icon: 'i-carbon-star-filled' },
] as const

/** Ce qu'il faut faire pour obtenir les deux objets, dans l'ordre. */
const unlocks = computed(() => [
  { id: 'croa', done: resistance.croaUnlocked },
  { id: 'belt', done: resistance.beltUnlocked },
])

function show() {
  fachType.value = fachHourType()
  open.value = true
}

function replay() {
  open.value = false
  anomaly.replaying = true
}

onBeforeUnmount(() => (anomaly.replaying = false))

const ending = ref(false)
function replayEnding() {
  open.value = false
  ending.value = true
}

const epilogue = ref(false)
function showEpilogue() {
  open.value = false
  epilogue.value = true
}
</script>

<template>
  <UiButton
    v-tooltip.bottom="t('components.anomaly.Help.button')"
    type="icon"
    size="xs"
    class="shrink-0 max-md:h-10 max-md:w-10"
    :class="count && '!w-auto gap-1.5 !px-2'"
    :aria-label="t('components.anomaly.Help.button')"
    aria-haspopup="dialog"
    @click="show"
  >
    <div class="i-mdi-virus text-fuchsia-500" />
    <span v-if="count" class="whitespace-nowrap text-xs font-bold tabular-nums">{{ maxed }} / {{ total }}</span>
  </UiButton>

  <UiModal v-model="open" size="md">
    <template #title>
      <span class="flex items-center gap-2">
        <span class="i-mdi-virus shrink-0 text-fuchsia-500" aria-hidden="true" />
        {{ t('components.anomaly.Help.title') }}
      </span>
    </template>

    <div class="flex flex-col gap-4 text-left">
      <p class="text-sm leading-snug">
        {{ t('components.anomaly.Help.intro') }}
      </p>

      <section class="border border-fuchsia-500/50 rounded-xl bg-fuchsia-500/10 p-3">
        <div class="flex items-baseline justify-between gap-3">
          <h3 class="text-xs text-fuchsia-600 font-bold tracking-wider uppercase dark:text-fuchsia-300">
            {{ t('components.anomaly.Help.goal') }}
          </h3>
          <span class="text-sm font-bold tabular-nums">
            {{ t('components.anomaly.Help.goalCount', { n: maxed, total }) }}
          </span>
        </div>
        <p class="mt-1 text-sm font-semibold leading-snug">
          {{ t('components.anomaly.Help.goalText') }}
        </p>
        <div
          class="mt-2 h-2 overflow-hidden rounded-full bg-gray-300/70 dark:bg-gray-700"
          role="progressbar"
          aria-valuemin="0"
          :aria-valuemax="total"
          :aria-valuenow="maxed"
          :aria-label="t('components.anomaly.Help.goal')"
        >
          <div class="h-full bg-fuchsia-500" :style="{ width: `${(maxed / total) * 100}%` }" />
        </div>
      </section>

      <section>
        <h3 class="mb-2 text-xs font-bold tracking-wider uppercase opacity-60">
          {{ t('components.anomaly.Help.unlocksTitle') }}
        </h3>
        <ul class="flex flex-col gap-3">
          <li v-for="item in unlocks" :key="item.id" class="flex gap-3">
            <span
              class="h-8 w-8 flex shrink-0 items-center justify-center rounded-lg"
              :class="item.done ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/10 opacity-70'"
              aria-hidden="true"
            >
              <span :class="item.done ? 'i-carbon-checkmark' : 'i-carbon-locked'" />
            </span>
            <span class="min-w-0">
              <span class="block text-sm font-bold leading-tight">
                {{ t(`components.anomaly.Help.${item.id}.title`) }}
                <span v-if="item.done" class="text-xs text-emerald-600 dark:text-emerald-400">· {{ t('components.anomaly.Help.unlocked') }}</span>
              </span>
              <span class="mt-0.5 block text-xs leading-snug opacity-80">
                {{ t(`components.anomaly.Help.${item.id}.text`) }}
              </span>
            </span>
          </li>
        </ul>
      </section>

      <section v-for="group in [{ id: 'rulesTitle', items: rules }, { id: 'extrasTitle', items: extras }]" :key="group.id">
        <h3 class="mb-2 text-xs font-bold tracking-wider uppercase opacity-60">
          {{ t(`components.anomaly.Help.${group.id}`) }}
        </h3>
        <ul class="flex flex-col gap-3">
          <li v-for="item in group.items" :key="item.id" class="flex gap-3">
            <span class="h-8 w-8 flex shrink-0 items-center justify-center rounded-lg bg-fuchsia-500/10 text-fuchsia-500" aria-hidden="true">
              <span :class="item.icon" />
            </span>
            <span class="min-w-0">
              <span class="block text-sm font-bold leading-tight">
                {{ t(`components.anomaly.Help.${item.id}.title`, { type: t(shlagemonTypes[fachType].name) }) }}
              </span>
              <span class="mt-0.5 block text-xs leading-snug opacity-80">
                {{ t(`components.anomaly.Help.${item.id}.text`) }}
              </span>
            </span>
          </li>
        </ul>
      </section>
    </div>

    <template #footer>
      <div class="w-full flex flex-col gap-2">
        <p v-if="busy" class="text-center text-xs opacity-70">
          {{ t('components.anomaly.Help.replayBusy') }}
        </p>
        <div v-if="anomaly.bossDefeated" class="flex justify-center gap-2">
          <UiButton variant="outline" :disabled="busy" @click="replayEnding">
            <span class="i-carbon-play-filled" aria-hidden="true" />
            {{ t('components.anomaly.Help.ending') }}
          </UiButton>
          <UiButton variant="outline" @click="showEpilogue">
            {{ t('components.anomaly.Epilogue.open') }}
          </UiButton>
        </div>
        <div class="flex justify-center gap-2">
          <UiButton variant="outline" :disabled="busy" @click="replay">
            <span class="i-carbon-play-filled" aria-hidden="true" />
            {{ t('components.anomaly.Help.replay') }}
          </UiButton>
          <UiButton type="valid" @click="open = false">
            {{ t('components.anomaly.Help.ok') }}
          </UiButton>
        </div>
      </div>
    </template>
  </UiModal>

  <AnomalyReveal v-if="anomaly.replaying" replay @done="anomaly.replaying = false" />
  <FinaleCinematic v-if="ending" replay @done="ending = false" />
  <AnomalyEpilogue v-model="epilogue" />
</template>
