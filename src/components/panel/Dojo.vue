<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import type { DexShlagemon } from '~/type/shlagemon'
import type { GeneStat } from '~/utils/genes'
import { ANOMALY_MAX_RARITY } from '~/constants/progression'
import { glandhi } from '~/data/characters/glandhi'
import { DOJO_GENE_DURATION_MS, DOJO_GENE_WINS, DOJO_SPARRING_WINS, dojoDurationMs, dojoTrainingWins, isRetouchReady } from '~/utils/dojo'
import { GENE_SPREAD, GENE_STATS } from '~/utils/genes'

const audio = useAudioStore()
const panel = useMainPanelStore()
const dojo = useDojoStore()
const game = useGameStore()
const dex = useShlagedexStore()
const MAX_RARITY = computed(() => useAnomalyStore().maxRarity)
const busyIds = useBusyShlagemonIds()
const { t, tm, locale } = useI18n()

/** Stats de tirage encore à retoucher, la plus faible d'abord (vide si pas prêt ou parfait). */
function retouchable(mon: DexShlagemon): GeneStat[] {
  if (!isRetouchReady(mon))
    return []
  const value = (s: GeneStat) => mon.genes?.[s] ?? 0
  return GENE_STATS.filter(s => value(s) < GENE_SPREAD).sort((a, b) => value(a) - value(b))
}

/**
 * Les Shlagémons à la rareté maximale et sans rien à retoucher ne sont cachés
 * que s'il en reste un à faire progresser ; sinon ils restent proposés pour une séance pour la forme.
 */
const hiddenIds = computed(() => {
  const canProgress = dex.shlagemons.some(m => (m.rarity < MAX_RARITY.value || retouchable(m).length > 0) && !busyIds.value.includes(m.id))
  return canProgress
    ? dex.shlagemons.filter(m => m.rarity >= MAX_RARITY.value && !retouchable(m).length).map(m => m.id)
    : []
})

const selected = ref<DexShlagemon | null>(null)
const selectorOpen = ref(false)
const howOpen = ref(false)
/** Rareté d'arrivée choisie avec la jauge. */
const target = ref(1)

const current = computed(() => selected.value?.rarity ?? 1)
const maxed = computed(() => current.value >= MAX_RARITY.value)
const safeMax = computed(() => Math.max(0, MAX_RARITY.value - current.value))
const points = computed(() => maxed.value
  ? 0
  : Math.min(safeMax.value, Math.max(1, target.value - current.value)))
/** Stat choisie pour la retouche ; `null` : séance pour la forme. */
const gene = ref<GeneStat | null>(null)
const canRetouch = computed(() => Boolean(selected.value && retouchable(selected.value).length))
const retouching = computed(() => canRetouch.value && gene.value !== null)
const perfect = computed(() => Boolean(selected.value && isRetouchReady(selected.value)) && !canRetouch.value)
/** Au plafond absolu de rareté mais pas encore de niveau : on dit ce qui manque. */
const needsLevel = computed(() => Boolean(selected.value && current.value >= ANOMALY_MAX_RARITY && !isRetouchReady(selected.value)))

const cost = computed(() => retouching.value
  ? dojo.geneCost()
  : dojo.costFor(current.value, points.value))
const wins = computed(() => {
  if (retouching.value)
    return DOJO_GENE_WINS
  return maxed.value
    ? DOJO_SPARRING_WINS
    : dojoTrainingWins(current.value, points.value, MAX_RARITY.value)
})
/** Une séance pour la forme (rareté maximale) dure aussi longtemps qu'un point. */
const durationMs = computed(() => retouching.value
  ? DOJO_GENE_DURATION_MS
  : dojoDurationMs(Math.max(1, points.value)))
const durationMin = computed(() => Math.round(durationMs.value / 60_000))
const endsAt = computed(() => new Date(dojo.now + durationMs.value))
const canStart = computed(() => Boolean(selected.value) && cost.value <= game.shlagidolar)

/** Plus grand nombre de points que le portefeuille permet de payer d'un coup. */
const affordablePoints = computed(() => {
  if (!selected.value)
    return 0
  let best = 0
  for (let k = 1; k <= safeMax.value; k++) {
    if (dojo.costFor(current.value, k) > game.shlagidolar)
      break
    best = k
  }
  return best
})

const QUICK = [1, 5, 10, 25] as const

const timeFormatter = computed(() => new Intl.DateTimeFormat(locale.value, { hour: '2-digit', minute: '2-digit' }))

/** Tri : terminés d'abord, puis par heure de fin. */
const jobs = computed(() => Object.values(dojo.byMonId)
  .filter((j): j is NonNullable<typeof j> => Boolean(j))
  .sort((a, b) => Number(b.status === 'completed') - Number(a.status === 'completed') || a.endsAt - b.endsAt))
const readyJobs = computed(() => jobs.value.filter(j => j.status === 'completed'))

const introFactory = computed(() => (jobs.value.length ? undefined : createIntro))

function monOf(id: string): DexShlagemon | null {
  return dex.shlagemons.find(m => m.id === id) ?? null
}

/** Réplique de Glandhi selon la situation, tirée une fois par changement d'état. */
const quipState = computed(() => {
  if (readyJobs.value.length)
    return 'completed'
  if (selected.value) {
    if (canRetouch.value)
      return 'retouch'
    return maxed.value ? 'maxed' : 'selected'
  }
  if (jobs.value.length)
    return 'running'
  return 'unselected'
})
const quip = ref('')
watch(quipState, () => {
  const base = `components.panel.Dojo.during.${quipState.value}`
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
      text: t('components.panel.Dojo.intro'),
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

function selectMon(mon: DexShlagemon) {
  selected.value = mon
  target.value = Math.min(MAX_RARITY.value, mon.rarity + 1)
  gene.value = retouchable(mon)[0] ?? null
  selectorOpen.value = false
}

function addPoints(n: number) {
  target.value = Math.min(MAX_RARITY.value, current.value + n)
}

function start() {
  const mon = selected.value
  if (!mon || !canStart.value)
    return
  const res = retouching.value
    ? dojo.startRetouch(mon.id, gene.value!)
    : dojo.startTraining(mon.id, mon.rarity, points.value)
  if (res.ok) {
    audio.playSynthSfx('djStart')
    selected.value = null
  }
  else {
    audio.playSynthSfx('shDeny')
  }
}

function collect(monId: string) {
  if (dojo.collect(monId))
    audio.playSynthSfx('djDone')
}

function collectAll() {
  // Un seul gong pour toute la fournée.
  const collected = [...readyJobs.value].filter(job => dojo.collect(job.monId))
  if (collected.length)
    audio.playSynthSfx('djDone')
}

defineExpose({ selected })
</script>

<template>
  <PanelPoiDialogFlow
    :title="t('components.panel.Dojo.title')"
    :character="glandhi"
    :create-intro="introFactory"
    :play-character-track="false"
    @exit="onExit"
  >
    <template #default>
      <div class="dojo tiny-scrollbar h-full min-h-0 w-full flex-1 overflow-y-auto">
        <div class="dojo__grid mx-auto max-w-5xl gap-3 p-1">
          <div class="dojo__quip flex items-start gap-2">
            <UiCharacterQuip class="min-w-0 flex-1" :character="glandhi" :text="quip" />
            <UiButton
              variant="ghost"
              tone="neutral"
              size="md"
              native-type="button"
              :aria-label="t('components.panel.Dojo.how')"
              @click="howOpen = true"
            >
              <div class="i-carbon-help" aria-hidden="true" />
            </UiButton>
          </div>

          <div class="dojo__col">
            <!-- Shlagémon à entraîner -->
            <section class="flex flex-col gap-3 border border-gray-200 rounded-2xl bg-white p-3 dark:border-gray-700 dark:bg-gray-800" style="order: 1" aria-labelledby="dojo-mon">
              <h3 id="dojo-mon" class="text-sm font-bold">
                {{ t('components.panel.Dojo.newTraining') }}
              </h3>
              <button
                type="button"
                class="min-h-20 flex items-center gap-3 border rounded-xl p-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-brand-600"
                :class="selected
                  ? 'border-gray-200 bg-gray-50 hover:border-brand-600 dark:border-gray-600 dark:bg-gray-900'
                  : 'justify-center border-dashed border-gray-400 hover:border-brand-600 dark:border-gray-500'"
                :aria-label="selected ? t('components.panel.Dojo.change', { name: t(selected.base.name) }) : t('components.panel.Dojo.selectMon')"
                @click="selectorOpen = true"
              >
                <template v-if="selected">
                  <span class="h-16 w-16 flex shrink-0"><ShlagemonImage :id="selected.base.id" :alt="t(selected.base.name)" :shiny="selected.isShiny" :ultra="selected.isUltra" class="h-full w-full object-contain" /></span>
                  <span class="min-w-0 flex flex-1 flex-col">
                    <span class="truncate font-bold">{{ t(selected.base.name) }}</span>
                    <span class="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300">
                      <ShlagemonRarity :rarity="selected.rarity" small />
                      {{ t('components.panel.Dojo.level', { n: selected.lvl }) }}
                    </span>
                  </span>
                  <span class="flex shrink-0 items-center gap-1 text-xs text-brand-ink font-semibold">
                    {{ t('components.panel.Dojo.changeShort') }}
                    <span class="i-mdi:swap-horizontal h-4 w-4" aria-hidden="true" />
                  </span>
                </template>
                <template v-else>
                  <span class="i-carbon:add-large h-6 w-6 text-gray-500 dark:text-gray-400" aria-hidden="true" />
                  <span class="text-sm font-semibold">{{ t('components.panel.Dojo.selectMon') }}</span>
                </template>
              </button>

              <p v-if="selected && maxed && !canRetouch" class="rounded-lg bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-900/30 dark:text-amber-200" role="status">
                {{ perfect ? t('components.panel.Dojo.retouch.perfect') : t('components.panel.Dojo.sparring.explain', { n: current }) }}
                <span v-if="needsLevel" class="mt-1 block font-semibold">{{ t('components.panel.Dojo.retouch.needsLevel') }}</span>
              </p>
              <DojoRarityGauge
                v-else-if="selected && !maxed"
                :current="current"
                :target="Math.max(target, current + 1)"
                @update:target="target = $event"
              />
            </section>

            <DojoStatsCompare
              v-if="selected && !maxed"
              style="order: 3"
              :current="current"
              :target="Math.max(target, current + 1)"
            />
          </div>

          <div class="dojo__col">
            <!-- Réglage, prix, lancement -->
            <section
              v-if="selected"
              class="flex flex-col gap-3 border border-gray-200 rounded-2xl bg-white p-3 dark:border-gray-700 dark:bg-gray-800"
              style="order: 2"
              aria-labelledby="dojo-plan"
            >
              <header class="flex items-baseline justify-between gap-2">
                <h3 id="dojo-plan" class="text-sm font-bold">
                  {{ canRetouch ? t('components.panel.Dojo.retouch.title') : maxed ? t('components.panel.Dojo.sparring.title') : t('components.panel.Dojo.plan') }}
                </h3>
                <span v-if="!maxed" class="text-lg font-bold tabular-nums">+{{ points }}</span>
              </header>

              <DojoGenePicker v-if="canRetouch && selected" v-model="gene" :mon="selected" />
              <div v-if="!maxed" class="flex flex-wrap gap-1.5" role="group" :aria-label="t('components.panel.Dojo.quick')">
                <UiButton
                  v-for="n in QUICK"
                  :key="n"
                  variant="tonal"
                  tone="neutral"
                  size="sm"
                  native-type="button"
                  :disabled="n > safeMax"
                  @click="addPoints(n)"
                >
                  +{{ n }}
                </UiButton>
                <UiButton
                  variant="tonal"
                  tone="brand"
                  size="sm"
                  native-type="button"
                  :disabled="affordablePoints < 1 || (affordablePoints === points)"
                  @click="addPoints(affordablePoints)"
                >
                  {{ t('components.panel.Dojo.maxAffordable', { n: affordablePoints }) }}
                </UiButton>
                <UiButton
                  variant="tonal"
                  tone="neutral"
                  size="sm"
                  native-type="button"
                  :disabled="points === safeMax"
                  @click="addPoints(safeMax)"
                >
                  {{ t('components.panel.Dojo.toMax') }}
                </UiButton>
              </div>

              <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
                <dt class="text-gray-600 dark:text-gray-300">
                  {{ t('components.panel.Dojo.duration.label') }}
                </dt>
                <dd class="text-right tabular-nums">
                  {{ t('components.panel.Dojo.duration.value', { n: durationMin }, durationMin) }}
                  <span class="text-xs text-gray-600 dark:text-gray-300">· {{ t('components.panel.Dojo.duration.endsAt', { time: timeFormatter.format(endsAt) }) }}</span>
                </dd>
              </dl>

              <UiCostBlock :amount="cost" :wins="wins" :budget="game.shlagidolar" />

              <UiButton variant="plain" tone="brand" size="lg" block native-type="button" :disabled="!canStart" @click="start">
                {{ t('components.panel.Dojo.cta.payAndStart') }}
              </UiButton>
            </section>

            <section
              v-else
              class="border border-gray-200 rounded-2xl bg-white p-3 dark:border-gray-700 dark:bg-gray-800"
              style="order: 2"
            >
              <DojoHowItWorks />
            </section>

            <!-- Entraînements en cours -->
            <section class="flex flex-col gap-2" style="order: 4" aria-labelledby="dojo-jobs">
              <header class="min-h-9 flex items-center gap-2">
                <h3 id="dojo-jobs" class="text-sm font-bold">
                  {{ t('components.panel.Dojo.jobs') }}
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
                  {{ t('components.panel.Dojo.cta.collectAll', { count: readyJobs.length }) }}
                </UiButton>
              </header>
              <ul v-if="jobs.length" class="flex flex-col gap-2">
                <DojoJobRow
                  v-for="job in jobs"
                  :key="job.monId"
                  :job="job"
                  :mon="monOf(job.monId)"
                  :progress="dojo.progressRatio(job.monId)"
                  :seconds="Math.ceil(dojo.remainingMs(job.monId) / 1000)"
                  :clock="timeFormatter.format(new Date(job.endsAt))"
                  @collect="collect(job.monId)"
                />
              </ul>
              <div v-else class="flex flex-col items-center gap-1 border border-gray-300 rounded-xl border-dashed p-4 text-center text-gray-600 dark:border-gray-600 dark:text-gray-300">
                <span class="i-carbon-timer h-8 w-8 opacity-40" aria-hidden="true" />
                <p class="text-sm font-semibold">
                  {{ t('components.panel.Dojo.emptyJobs') }}
                </p>
                <p class="text-xs">
                  {{ t('components.panel.Dojo.emptyJobsHint') }}
                </p>
              </div>
            </section>
          </div>
        </div>

        <ShlagemonSelectModal
          v-model="selectorOpen"
          :title="t('components.panel.Dojo.selectMon')"
          :disabled-ids="busyIds"
          :hidden-ids="hiddenIds"
          @select="selectMon"
        />
        <UiModal v-model="howOpen" :title="t('components.panel.Dojo.how')" size="md">
          <DojoHowItWorks />
        </UiModal>
      </div>
    </template>
  </PanelPoiDialogFlow>
</template>

<style scoped>
.dojo {
  container-type: inline-size;
  container-name: dojo;
}
.dojo__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
}
/* Étroit : les colonnes disparaissent et les blocs se rangent selon `order`. */
.dojo__col {
  display: contents;
}
@container dojo (min-width: 42rem) {
  .dojo__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
  }
  .dojo__quip {
    grid-column: 1 / -1;
  }
  .dojo__col {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    min-width: 0;
  }
}
</style>
