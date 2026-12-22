<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import type { DexShlagemon } from '~/type/shlagemon'
import type { ImplantId } from '~/utils/implants'
import { etronMuscle } from '~/data/characters/etron-muscle'
import { formatCompact } from '~/utils/formatCompact'
import { IMPLANT_BASE_COST, IMPLANT_IDS, implantCritChance, implantTotal } from '~/utils/implants'

/**
 * Étron Muscle's Giga-Usine (Giga Schlag village): the end-game money sink.
 * Pick a Shlagémon, then buy levels of its four implants, without limit.
 * Étron comments every purchase in the speech bubble.
 */
const audio = useAudioStore()
const panel = useMainPanelStore()
const factory = useFactoryStore()
const game = useGameStore()
const dex = useShlagedexStore()
const wildLevel = useWildLevelStore()
const busyIds = useBusyShlagemonIds()
const { t, locale } = useI18n()

/** Lines of Étron, by situation; each has `count` numbered variants. */
const QUIPS = {
  welcome: 3,
  buy: 6,
  max: 3,
  milestone: 3,
  broke: 3,
  critHigh: 1,
} as const
type QuipKind = keyof typeof QUIPS

const quip = ref<string>('')

function say(kind: QuipKind, params: Record<string, string | number> = {}) {
  const n = 1 + Math.floor(Math.random() * QUIPS[kind])
  quip.value = t(`components.panel.Factory.quips.${kind}.${n}`, params)
}

function createIntro(next: () => void): DialogNode[] {
  const first = !factory.introSeen
  return [
    {
      id: 'intro',
      text: t(first ? 'components.panel.Factory.intro.first' : 'components.panel.Factory.intro.again'),
      responses: [
        {
          label: t('components.panel.Factory.intro.cta'),
          type: 'primary',
          action: () => {
            factory.markIntroSeen()
            next()
          },
        },
      ],
    },
  ]
}

function createOutro(_: string | undefined, exit: () => void): DialogNode[] {
  return [
    {
      id: 'outro',
      text: t('components.panel.Factory.outro'),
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

const selected = ref<DexShlagemon | null>(dex.activeShlagemon)
const selectorOpen = ref(false)
const isBusy = computed(() => !!selected.value && busyIds.value.includes(selected.value.id))
const total = computed(() => implantTotal(selected.value?.implants))

onMounted(() => {
  if (game.shlagidolar < IMPLANT_BASE_COST)
    say('broke')
  else
    say('welcome')
})

function selectMon(mon: DexShlagemon) {
  selected.value = mon
  selectorOpen.value = false
  say('welcome')
}

/** Current value of the stat each implant boosts, every bonus applied. */
function statValue(mon: DexShlagemon, id: ImplantId): number | undefined {
  if (id === 'attack')
    return dex.effectiveAttack(mon)
  if (id === 'defense')
    return dex.effectiveDefense(mon)
  if (id === 'vitality')
    return dex.maxHp(mon)
  return undefined
}

function buy(id: ImplantId, count: 1 | 'max') {
  const mon = selected.value
  if (!mon || isBusy.value)
    return
  const before = factory.levelOf(mon, id)
  const result = factory.buy(mon, id, count)
  if (!result.ok) {
    audio.playSynthSfx('shDeny')
    say('broke')
    return
  }
  const name = t(`components.factory.ImplantCard.implants.${id}.name`)
  const level = result.level
  audio.playSynthSfx(Math.floor(level / 10) > Math.floor(before / 10) || result.levels > 1
    ? 'fxUpgrade'
    : 'fxImplant')
  if (id === 'crit' && implantCritChance(level) >= 0.25 && implantCritChance(before) < 0.25) {
    say('critHigh')
  }
  else if (Math.floor(level / 10) > Math.floor(before / 10)) {
    say('milestone', { name, n: Math.floor(level / 10) * 10 })
  }
  else if (result.levels > 1) {
    say('max', {
      n: result.levels,
      cost: formatCompact(result.cost, locale.value),
    })
  }
  else {
    say('buy', { name })
  }
}
</script>

<template>
  <PanelPoiDialogFlow
    :title="t('components.panel.Factory.title')"
    :exit-text="t('components.panel.Factory.exit')"
    :character="etronMuscle"
    :create-intro="createIntro"
    :create-outro="createOutro"
    @exit="panel.showVillage()"
  >
    <template #default>
      <div class="min-h-0 w-full flex flex-1 flex-col gap-3 overflow-y-auto p-1" md="p-2">
        <!-- Étron's comment on the last action -->
        <div class="flex items-start gap-2">
          <div class="h-12 w-12 shrink-0 overflow-hidden border-2 border-sky-300 rounded-full bg-sky-50 dark:border-sky-700 dark:bg-sky-950">
            <CharacterImage
              :id="etronMuscle.id"
              :alt="etronMuscle.name"
              :icon="etronMuscle.icon"
              class="object-cover object-top"
            />
          </div>
          <p
            class="relative flex-1 rounded-2xl rounded-tl-none bg-sky-50 px-3 py-2 text-sm dark:bg-sky-950/50"
            role="status"
            aria-live="polite"
          >
            <span class="sr-only">{{ etronMuscle.name }} :</span>
            {{ quip }}
          </p>
        </div>

        <!-- Selected Shlagémon -->
        <button
          v-if="selected"
          type="button"
          class="flex items-center gap-3 border border-gray-200 rounded-2xl bg-white p-2 text-left transition dark:border-gray-700 hover:border-sky-400 dark:bg-gray-800 focus-visible:outline-2 focus-visible:outline-sky-500"
          :aria-label="t('components.panel.Factory.change', { name: t(selected.base.name) })"
          @click="selectorOpen = true"
        >
          <div class="h-14 w-14 shrink-0">
            <ShlagemonImage
              :id="selected.base.id"
              :alt="t(selected.base.name)"
              :shiny="selected.isShiny" :ultra="selected.isUltra"
              class="h-full w-full object-contain"
            />
          </div>
          <span class="min-w-0 flex flex-1 flex-col">
            <span class="truncate font-bold">{{ t(selected.base.name) }}</span>
            <span class="text-xs text-gray-500 dark:text-gray-400">
              {{ t('components.panel.Factory.monInfo', { lvl: selected.lvl, rarity: selected.rarity }) }}
            </span>
            <span v-if="isBusy" class="text-xs text-amber-600 dark:text-amber-400">
              {{ t('components.panel.Factory.busy') }}
            </span>
          </span>
          <span
            v-if="total"
            v-tooltip="t('components.panel.Factory.totalLabel', { n: total })"
            class="flex shrink-0 items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-xs text-sky-800 font-bold dark:bg-sky-900/60 dark:text-sky-200"
          >
            <span class="i-mdi:cog h-3.5 w-3.5" aria-hidden="true" />
            <UiNum :value="total" />
          </span>
          <span class="flex shrink-0 items-center gap-1 text-xs text-sky-700 font-semibold dark:text-sky-300">
            {{ t('components.panel.Factory.changeShort') }}
            <span class="i-mdi:swap-horizontal h-4 w-4" aria-hidden="true" />
          </span>
        </button>
        <UiButton v-else type="primary" class="self-center" @click="selectorOpen = true">
          {{ t('components.panel.Factory.select') }}
        </UiButton>

        <!-- Implants -->
        <div v-if="selected" class="grid gap-2" md="grid-cols-2 gap-3">
          <FactoryImplantCard
            v-for="id in IMPLANT_IDS"
            :key="id"
            :implant="id"
            :level="factory.levelOf(selected, id)"
            :budget="game.shlagidolar"
            :highest-wild-level="wildLevel.highestWildLevel"
            :stat-value="statValue(selected, id)"
            :disabled="isBusy"
            @buy="(count: 1 | 'max') => buy(id, count)"
          />
        </div>

        <p v-if="factory.totalSpent > 0" class="text-center text-xs text-gray-500 dark:text-gray-400">
          {{ t('components.panel.Factory.spent', { amount: formatCompact(factory.totalSpent, locale), n: factory.totalLevels }) }}
        </p>
      </div>

      <ShlagemonSelectModal
        v-model="selectorOpen"
        :title="t('components.panel.Factory.select')"
        @select="selectMon"
      />
    </template>
  </PanelPoiDialogFlow>
</template>
