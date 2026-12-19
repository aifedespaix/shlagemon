<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import type { DexShlagemon } from '~/type/shlagemon'
import { mamieRoupille } from '~/data/characters/mamie-roupille'
import { EXHAUSTION_MS, REST_SLOTS, REST_SPEEDUP } from '~/utils/fatigue'

/**
 * « Au Veau Couché », l'auberge de Mamie Roupille : un Shlagémon fatigué y
 * récupère 60 fois plus vite (24 h d'épuisement deviennent 24 min).
 */
const panel = useMainPanelStore()
const dex = useShlagedexStore()
const fatigue = useFatigueStore()
const { t, tm } = useI18n()

const restMinutes = Math.round(EXHAUSTION_MS / REST_SPEEDUP / 60_000)

const quip = ref('')
function say(kind: 'welcome' | 'rest' | 'release' | 'full') {
  const lines = tm(`components.panel.RestHome.quips.${kind}`)
  const n = Array.isArray(lines)
    ? lines.length
    : 1
  quip.value = t(`components.panel.RestHome.quips.${kind}.${Math.floor(Math.random() * n)}`)
}
say('welcome')

/** À l'auberge : les plus avancés dans leur repos d'abord. */
const sleepers = computed(() => [...fatigue.resting].sort((a, b) => fatigue.levelOf(a) - fatigue.levelOf(b)))

/** À coucher : ceux qui sont fatigués, les plus cuits d'abord. */
const tired = computed(() => dex.shlagemons
  .filter(m => !m.resting && !m.busy && fatigue.levelOf(m) >= 1)
  .sort((a, b) => fatigue.levelOf(b) - fatigue.levelOf(a)))

function lay(mon: DexShlagemon) {
  if (fatigue.rest(mon.id))
    say('rest')
  else
    say('full')
}
function wake(mon: DexShlagemon) {
  if (fatigue.release(mon.id))
    say('release')
}

function createIntro(next: () => void): DialogNode[] {
  return [
    {
      id: 'intro',
      text: t('components.panel.RestHome.intro', { minutes: restMinutes, slots: REST_SLOTS }),
      responses: [
        {
          label: t('components.panel.RestHome.cta'),
          type: 'primary',
          action: next,
        },
      ],
    },
  ]
}
function createOutro(_: string | undefined, exit: () => void): DialogNode[] {
  return [
    {
      id: 'outro',
      text: t('components.panel.RestHome.outro'),
      responses: [
        {
          label: t('components.ui.Infos.ok'),
          type: 'valid',
          action: exit,
        },
      ],
    },
  ]
}
</script>

<template>
  <PanelPoiDialogFlow
    :title="t('components.panel.RestHome.title')"
    :exit-text="t('components.panel.RestHome.exit')"
    :character="mamieRoupille"
    :create-intro="createIntro"
    :create-outro="createOutro"
    :play-character-track="false"
    @exit="panel.showVillage()"
  >
    <div class="min-h-0 w-full flex flex-1 flex-col gap-3 overflow-y-auto p-1 [&>*]:shrink-0" md="p-2">
      <div class="flex items-start gap-2 border border-sky-300 rounded-2xl bg-sky-50 p-2 dark:border-sky-800 dark:bg-sky-950/30">
        <div class="h-16 w-16 shrink-0">
          <CharacterImage :id="mamieRoupille.id" :alt="mamieRoupille.name" :icon="mamieRoupille.icon" />
        </div>
        <p class="flex-1 rounded-2xl rounded-tl-none bg-white px-3 py-2 text-sm dark:bg-gray-800" role="status" aria-live="polite">
          <span class="sr-only">{{ mamieRoupille.name }} :</span>
          {{ quip }}
        </p>
      </div>

      <section class="flex flex-col gap-2 border border-gray-200 rounded-2xl bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
        <h3 class="flex items-center justify-between font-bold">
          {{ t('components.panel.RestHome.sleepers') }}
          <span class="text-xs font-normal opacity-75">{{ t('components.panel.RestHome.places', { used: sleepers.length, slots: REST_SLOTS }) }}</span>
        </h3>
        <p v-if="!sleepers.length" class="text-sm opacity-75">
          {{ t('components.panel.RestHome.empty', { minutes: restMinutes }) }}
        </p>
        <ul v-else class="flex flex-col gap-1">
          <li v-for="mon in sleepers" :key="mon.id" class="flex items-center gap-2 border border-gray-200 rounded-xl px-2 py-1 dark:border-gray-700">
            <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" class="h-10 w-10 shrink-0 object-contain" />
            <div class="min-w-0 flex flex-1 flex-col gap-0.5">
              <span class="truncate text-sm font-semibold">{{ t(mon.base.name) }} <span class="text-xs font-normal opacity-75">{{ t('components.panel.RestHome.level', { lvl: mon.lvl }) }}</span></span>
              <ShlagemonFatigueBar :mon="mon" always />
            </div>
            <UiButton size="sm" variant="outline" @click="wake(mon)">
              {{ t('components.panel.RestHome.wake') }}
            </UiButton>
          </li>
        </ul>
      </section>

      <section class="flex flex-col gap-2 border border-gray-200 rounded-2xl bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
        <h3 class="font-bold">
          {{ t('components.panel.RestHome.tired') }}
        </h3>
        <p v-if="!tired.length" class="text-sm opacity-75">
          {{ t('components.panel.RestHome.noneTired') }}
        </p>
        <ul v-else class="flex flex-col gap-1">
          <li v-for="mon in tired" :key="mon.id" class="flex items-center gap-2 border border-gray-200 rounded-xl px-2 py-1 dark:border-gray-700">
            <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" class="h-10 w-10 shrink-0 object-contain" />
            <div class="min-w-0 flex flex-1 flex-col gap-0.5">
              <span class="truncate text-sm font-semibold">{{ t(mon.base.name) }} <span class="text-xs font-normal opacity-75">{{ t('components.panel.RestHome.level', { lvl: mon.lvl }) }}</span></span>
              <ShlagemonFatigueBar :mon="mon" always />
            </div>
            <UiButton size="sm" type="primary" :disabled="!fatigue.freeSlots" @click="lay(mon)">
              {{ t('components.panel.RestHome.lay') }}
            </UiButton>
          </li>
        </ul>
        <p v-if="tired.length && !fatigue.freeSlots" class="text-xs text-amber-700 dark:text-amber-300">
          {{ t('components.panel.RestHome.full') }}
        </p>
      </section>

      <details class="text-xs text-gray-600 dark:text-gray-300">
        <summary class="min-h-11 flex cursor-pointer items-center">
          {{ t('components.panel.RestHome.rulesTitle') }}
        </summary>
        <p>{{ t('components.panel.RestHome.rules', { minutes: restMinutes }) }}</p>
      </details>
    </div>
  </PanelPoiDialogFlow>
</template>
