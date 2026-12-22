<script setup lang="ts">
import type { EggType } from '~/stores/egg'
import type { DialogNode } from '~/type/dialog'
import type { DexShlagemon } from '~/type/shlagemon'
import { norman } from '~/data/characters/norman'

const audio = useAudioStore()
const { t, tm, locale } = useI18n()
const breeding = useBreedingStore()
const dex = useShlagedexStore()
const game = useGameStore()
const panel = useMainPanelStore()
const busyIds = useBusyShlagemonIds()

const selectorOpen = ref(false)
const selected = computed(() => breeding.selectedMon)

/** Tri : les élevages terminés d'abord, puis par heure de fin. */
const jobs = computed(() => [...breeding.allJobs].sort((a, b) =>
  Number(b.status === 'completed') - Number(a.status === 'completed') || a.endsAt - b.endsAt))
const readyJobs = computed(() => jobs.value.filter(j => j.status === 'completed'))

const introFactory = computed(() => (jobs.value.length ? undefined : createIntro))

defineExpose({
  /** Parent choisi, exposé pour les tests. */
  selected,
})

/** Parents qu'on ne peut pas confier : occupés, ou dont le type d'œuf est déjà en élevage. */
const unavailableIds = computed(() => {
  const ids = new Set(busyIds.value)
  for (const mon of dex.shlagemons) {
    if (breeding.isTypeBusy(mon))
      ids.add(mon.id)
  }
  return [...ids]
})

const typeBusy = computed(() => selected.value
  ? breeding.isTypeBusy(selected.value)
  : false)

const timeFormatter = computed(() => new Intl.DateTimeFormat(locale.value, { hour: '2-digit', minute: '2-digit' }))

function monOf(monId: string): DexShlagemon | null {
  return dex.shlagemons.find(m => m.id === monId) ?? null
}

/** Réplique de Norman selon la situation, tirée une fois par changement d'état. */
const quipState = computed(() => {
  if (readyJobs.value.length)
    return 'completed'
  if (selected.value)
    return 'selected'
  if (jobs.value.length)
    return 'running'
  return 'unselected'
})
const quip = ref('')
watch(quipState, () => {
  const base = `components.panel.Breeding.during.${quipState.value}`
  if (quipState.value === 'unselected') {
    quip.value = t(base)
    return
  }
  const lines = tm(base)
  const list = Array.isArray(lines)
    ? lines
    : []
  const i = list.length
    ? Math.floor(Math.random() * list.length)
    : 0
  quip.value = t(`${base}.${i}`, {
    shlagemon_name: selected.value
      ? t(selected.value.base.name)
      : '',
  })
}, { immediate: true })

function onExit() {
  panel.showVillage()
}

function createIntro(next: () => void): DialogNode[] {
  return [
    {
      id: 'intro',
      text: t('components.panel.Breeding.intro'),
      responses: [
        {
          label: t('components.ui.Infos.ok'),
          type: 'primary',
          action: next,
        },
      ],
    },
  ]
}

function createOutro(_: string | undefined, exit: () => void): DialogNode[] {
  const key = jobs.value.length ? 'running' : 'idle'
  return [
    {
      id: 'outro',
      text: t(`components.panel.Breeding.outro.${key}`),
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

function selectMon(mon: Readonly<{ id: string }>) {
  breeding.setSelected(mon.id)
  selectorOpen.value = false
}

function start() {
  audio.playSynthSfx(breeding.startSelected()
    ? 'brStart'
    : 'shDeny')
}

function collect(type: EggType) {
  if (breeding.collectEgg(type))
    audio.playSynthSfx('brEgg')
}

function collectAll() {
  const collected = [...readyJobs.value].filter(job => breeding.collectEgg(job.type))
  if (collected.length)
    audio.playSynthSfx('brEgg')
}
</script>

<template>
  <PanelPoiDialogFlow
    :title="t('components.panel.Breeding.title')"
    :exit-text="t('components.panel.Breeding.exit')"
    :character="norman"
    :create-intro="introFactory"
    :create-outro="createOutro"
    :play-character-track="false"
    @exit="onExit"
  >
    <template #default>
      <div class="breeding tiny-scrollbar h-full min-h-0 w-full flex-1 overflow-y-auto">
        <div class="breeding__grid mx-auto max-w-5xl gap-3 p-1">
          <UiCharacterQuip class="breeding__quip" :character="norman" :text="quip" />

          <BreedingComposer
            :mon="selected"
            :cost="breeding.selectedCost"
            :budget="game.shlagidolar"
            :type-busy="typeBusy"
            @select="selectorOpen = true"
            @start="start"
          />

          <section class="flex flex-col gap-2" aria-labelledby="breeding-jobs">
            <header class="min-h-9 flex items-center gap-2">
              <h3 id="breeding-jobs" class="text-sm font-bold">
                {{ t('components.panel.Breeding.jobs') }}
              </h3>
              <span v-if="jobs.length" class="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold tabular-nums dark:bg-gray-800">
                {{ jobs.length }}
              </span>
              <UiButton
                v-if="readyJobs.length > 1"
                class="ml-auto"
                variant="plain"
                tone="brand"
                size="sm"
                native-type="button"
                @click="collectAll"
              >
                {{ t('components.panel.Breeding.cta.collectAll', { count: readyJobs.length }) }}
              </UiButton>
            </header>

            <ul v-if="jobs.length" class="flex flex-col gap-2">
              <BreedingJobRow
                v-for="job in jobs"
                :key="job.type"
                :job="job"
                :mon="monOf(job.monId)"
                :progress="breeding.progress(job.type)"
                :seconds="Math.ceil(breeding.remainingMs(job.type) / 1000)"
                :clock="timeFormatter.format(new Date(job.endsAt))"
                @collect="collect(job.type)"
              />
            </ul>
            <div v-else class="flex flex-col items-center gap-1 border border-gray-300 rounded-xl border-dashed p-4 text-center text-gray-600 dark:border-gray-600 dark:text-gray-300">
              <span class="i-game-icons:cosmic-egg h-10 w-10 opacity-30" aria-hidden="true" />
              <p class="text-sm font-semibold">
                {{ t('components.panel.Breeding.emptyJobs') }}
              </p>
              <p class="text-xs">
                {{ t('components.panel.Breeding.emptyJobsHint') }}
              </p>
            </div>
            <p v-if="jobs.length" class="text-xs text-gray-600 dark:text-gray-300">
              {{ t('components.panel.Breeding.collectHint') }}
            </p>
          </section>
        </div>

        <ShlagemonSelectModal
          v-model="selectorOpen"
          :title="t('components.panel.Breeding.selectMon')"
          :disabled-ids="unavailableIds"
          @select="selectMon"
        />
      </div>
    </template>
  </PanelPoiDialogFlow>
</template>

<style scoped>
.breeding {
  container-type: inline-size;
  container-name: breeding;
}
.breeding__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
}
@container breeding (min-width: 42rem) {
  .breeding__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
  }
  .breeding__quip {
    grid-column: 1 / -1;
  }
}
</style>
