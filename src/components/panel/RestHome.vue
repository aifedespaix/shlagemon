<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import type { DexShlagemon } from '~/type/shlagemon'
import type { Bed } from '~/utils/innBeds'
import { ondejeune } from '~/data/characters/ondejeune'
import { getCharacterTrack, getZoneTrack } from '~/data/music'
import { REST_SLOTS } from '~/utils/fatigue'
import { syncBeds } from '~/utils/innBeds'

/**
 * « Au Veau Couché », la chambre d'hôtes d'Ondéjeune : cinq lits qui tiennent à
 * l'écran sans faire défiler la page, une berceuse et les bruits de la nuit. Les
 * Shlagémons fatigués y récupèrent bien plus vite. Sur PC la liste des fatigués
 * reste à droite ; sur téléphone un lit libre ouvre le choix.
 */
const audio = useAudioStore()
const panel = useMainPanelStore()
const dex = useShlagedexStore()
const fatigue = useFatigueStore()
const { t, tm } = useI18n()

const quip = ref('')
function say(kind: 'welcome' | 'rest' | 'release' | 'full' | 'ready') {
  const lines = tm(`components.panel.RestHome.quips.${kind}`)
  const n = Array.isArray(lines)
    ? lines.length
    : 1
  quip.value = t(`components.panel.RestHome.quips.${kind}.${Math.floor(Math.random() * n)}`)
}
say('welcome')

/** Un lit par place ; chacun garde le sien, même pendant qu'il se lève. */
const slots = shallowRef<(Bed | null)[]>(syncBeds(
  new Array<Bed | null>(REST_SLOTS).fill(null),
  fatigue.resting.map(m => m.id),
).map(b => b && { id: b.id, phase: 'asleep' as const }))
/** Lit touché par le joueur, où ira le prochain Shlagémon choisi. */
let wantedBed: number | null = null

/** Durée des animations de Cot.vue, avec un petit décalage entre les lits. */
const BED_ANIM = 1900
const BED_STAGGER = 220
const bedTimers = new Map<string, ReturnType<typeof setTimeout>>()
function settle(id: string, delay: number) {
  clearTimeout(bedTimers.get(id))
  bedTimers.set(id, setTimeout(() => {
    slots.value = slots.value.map((b) => {
      if (b?.id !== id)
        return b
      return b.phase === 'waking'
        ? null
        : { id, phase: 'asleep' }
    })
  }, BED_ANIM + delay))
}
const bedDelays = ref<Record<string, number>>({})

watch(() => fatigue.resting.map(m => m.id).join(), () => {
  const before = slots.value
  const next = syncBeds(before, fatigue.resting.map(m => m.id), wantedBed)
  wantedBed = null
  const changed = next.filter((b): b is Bed => !!b && !before.some(o => o?.id === b.id && o.phase === b.phase))
  let entering = 0
  for (const bed of changed) {
    const delay = bed.phase === 'entering'
      ? entering++ * BED_STAGGER
      : 0
    bedDelays.value[bed.id] = delay
    settle(bed.id, delay)
  }
  slots.value = next
  if (entering)
    audio.playSynthSfx('innBed')
  if (changed.some(b => b.phase === 'waking'))
    audio.playSynthSfx('innWake')
})
onBeforeUnmount(() => bedTimers.forEach(clearTimeout))

const beds = computed(() => slots.value.map((bed) => {
  const mon = bed
    ? dex.shlagemons.find(m => m.id === bed.id)
    : undefined
  return bed && mon
    ? { mon, phase: bed.phase }
    : { mon: null, phase: undefined }
}))
const freeBeds = computed(() => REST_SLOTS - fatigue.resting.length)

/** Dans la salle : les fatigués, les plus cuits d'abord. */
const tired = computed(() => dex.shlagemons
  .filter(m => !m.resting && !m.busy && fatigue.levelOf(m) >= 1)
  .sort((a, b) => fatigue.levelOf(b) - fatigue.levelOf(a)))

/** Combien le gros bouton peut coucher d'un coup. */
const fillable = computed(() => Math.min(freeBeds.value, tired.value.length))
function fillBeds() {
  let laid = 0
  for (const mon of tired.value.slice(0, fillable.value)) {
    laid += fatigue.rest(mon.id)
      ? 1
      : 0
  }
  if (!laid)
    return
  say('rest')
}

/** La berceuse de la maison, puis le morceau de la zone en repartant. */
const LULLABY = getCharacterTrack('au-veau-couche')
const zone = useZoneStore()
let night: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  if (LULLABY)
    audio.fadeToMusic(LULLABY)
  night = setInterval(() => {
    if (document.hidden)
      return
    if (Math.random() < 0.6)
      audio.playSynthSfx('innCricket')
    if (fatigue.resting.length && Math.random() < 0.4)
      audio.playSynthSfx('innSnore')
  }, 2800)
})
onBeforeUnmount(() => {
  clearInterval(night)
  // Sorti par la carte ou le menu : la berceuse ne suit pas le joueur.
  const track = getZoneTrack(zone.current.id, zone.current.type)
  if (LULLABY && track && audio.currentTrack() === LULLABY)
    audio.fadeToMusic(track)
})

const rulesOpen = ref(false)
const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root)
const wide = computed(() => width.value >= 720)
const fillLabel = computed(() => {
  if (fillable.value)
    return t('components.panel.RestHome.fill', { n: fillable.value }, fillable.value)
  return freeBeds.value
    ? t('components.panel.RestHome.noneBtn')
    : t('components.panel.RestHome.noBeds')
})
const picking = ref(false)
function openPicker(bed: number) {
  wantedBed = bed
  picking.value = true
}
function lay(mon: DexShlagemon) {
  say(fatigue.rest(mon.id)
    ? 'rest'
    : 'full')
  // La fenêtre se ferme pour qu'on le voie se coucher.
  picking.value = false
}
function wake(mon: DexShlagemon) {
  if (fatigue.release(mon.id)) {
    say(fatigue.levelOf(mon) <= 0
      ? 'ready'
      : 'release')
  }
}

function createIntro(next: () => void): DialogNode[] {
  return [
    {
      id: 'intro',
      text: t('components.panel.RestHome.intro', { slots: REST_SLOTS }),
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
</script>

<template>
  <PanelPoiDialogFlow
    :title="t('components.panel.RestHome.title')"
    :character="ondejeune"
    :create-intro="createIntro"
    :play-character-track="false"
    @exit="panel.showVillage()"
  >
    <div ref="root" class="rest min-h-0 w-full flex flex-1 flex-col gap-2 overflow-hidden rounded-2xl p-2" :class="{ wide }">
      <div class="host">
        <div class="avatar">
          <CharacterImage :id="ondejeune.id" :alt="ondejeune.name" class="object-cover object-top" />
        </div>
        <p class="bubble" role="status" aria-live="polite">
          <span class="sr-only">{{ ondejeune.name }} :</span>
          {{ quip }}
        </p>
        <button type="button" class="help" :aria-label="t('components.panel.RestHome.rulesTitle')" @click="rulesOpen = true">
          ?
        </button>
      </div>

      <div class="cols">
        <!-- Les lits -->
        <ul class="beds tiny-scrollbar" :aria-label="t('components.panel.RestHome.roomLabel')">
          <li v-for="({ mon, phase }, i) in beds" :key="i" class="bed">
            <ResthomeCot :mon="mon" :phase="phase" :delay="mon ? bedDelays[mon.id] : 0" />
            <template v-if="mon">
              <div class="info">
                <b class="truncate">{{ t(mon.base.name) }}</b>
                <ShlagemonFatigueBar :mon="mon" always compact class="info-bar" />
              </div>
              <button type="button" class="wake" :disabled="phase === 'waking'" @click="wake(mon)">
                {{ t('components.panel.RestHome.wake') }}
              </button>
            </template>
            <button
              v-else
              type="button"
              class="lay"
              :disabled="!tired.length"
              :aria-label="t('components.panel.RestHome.addAria', { n: i + 1 })"
              @click="openPicker(i)"
            >
              + {{ t('components.panel.RestHome.addSomeone') }}
            </button>
          </li>
        </ul>

        <!-- PC : la liste reste à droite -->
        <!-- Toujours de nuit : les lignes prennent leur habit sombre -->
        <aside v-if="wide" class="side dark">
          <div class="flex items-baseline justify-between gap-2">
            <h3 class="font-bold">
              {{ t('components.panel.RestHome.tired') }}
            </h3>
            <span class="text-xs opacity-70">{{ freeBeds
              ? t('components.panel.RestHome.freeBeds', { n: freeBeds }, freeBeds)
              : t('components.panel.RestHome.noBeds') }}</span>
          </div>
          <ul v-if="tired.length" class="tiny-scrollbar min-h-0 flex flex-1 flex-col gap-1.5 overflow-y-auto">
            <ResthomeTiredRow v-for="m in tired" :key="m.id" :mon="m" :full="!freeBeds" @lay="lay" />
          </ul>
          <div v-else class="empty">
            <b>{{ t('components.panel.RestHome.emptyTitle') }}</b>
            {{ t('components.panel.RestHome.noneTired') }}
          </div>
          <button type="button" class="fill mt-auto" :disabled="!fillable" data-testid="inn-fill" @click="fillBeds">
            {{ fillLabel }}
          </button>
        </aside>
      </div>

      <button v-if="!wide" type="button" class="fill shrink-0" :disabled="!fillable" data-testid="inn-fill" @click="fillBeds">
        {{ fillLabel }}
      </button>
    </div>

    <UiModal v-model="picking" :title="t('components.panel.RestHome.pickTitle')" size="md">
      <ul v-if="tired.length" class="flex flex-col gap-1.5">
        <ResthomeTiredRow v-for="m in tired" :key="m.id" :mon="m" :full="!freeBeds" @lay="lay" />
      </ul>
      <div v-else class="empty">
        <b>{{ t('components.panel.RestHome.emptyTitle') }}</b>
        {{ t('components.panel.RestHome.noneTired') }}
      </div>
    </UiModal>
    <UiModal v-model="rulesOpen" :title="t('components.panel.RestHome.rulesTitle')" size="sm">
      <p class="text-sm">
        {{ t('components.panel.RestHome.rules') }}
      </p>
    </UiModal>
  </PanelPoiDialogFlow>
</template>

<style scoped>
.rest {
  background: #0d1530;
  color: #e8ecfa;
}
.host {
  display: flex;
  flex: none;
  align-items: center;
  gap: 0.6rem;
}
.avatar {
  width: 3rem;
  height: 3rem;
  flex: none;
  overflow: hidden;
  border-radius: 50%;
  border: 2px solid #f5c15a;
  background: #16214a;
}
.bubble {
  flex: 1;
  min-width: 0;
  margin: 0;
  background: rgb(255 255 255 / 0.1);
  border-radius: 14px;
  padding: 0.45rem 0.75rem;
  font-size: 0.8rem;
}
.help {
  width: 2.5rem;
  height: 2.5rem;
  flex: none;
  border-radius: 50%;
  border: 1px solid rgb(255 255 255 / 0.25);
  font-weight: 800;
  cursor: pointer;
}
.cols {
  display: flex;
  min-height: 0;
  flex: 1;
  gap: 0.75rem;
}
.beds {
  display: grid;
  min-width: 0;
  min-height: 0;
  flex: 1;
  grid-template-rows: repeat(5, minmax(3.5rem, 1fr));
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
  overflow-y: auto;
}
.bed {
  display: flex;
  min-width: 0;
  min-height: 0;
  align-items: center;
  gap: 0.6rem;
  border-radius: 0.75rem;
  background: #16214a;
  padding: 0.25rem 0.5rem;
}
.info {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  font-size: 0.85rem;
}
.info-bar {
  color: #9fabd0;
}
.wake {
  flex: none;
  min-height: 2.5rem;
  border-radius: 0.6rem;
  border: 1px solid rgb(255 255 255 / 0.25);
  background: rgb(255 255 255 / 0.12);
  padding: 0 0.75rem;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}
.wake:disabled {
  opacity: 0.4;
  cursor: default;
}
.lay {
  flex: 1;
  min-height: 2.5rem;
  border-radius: 0.6rem;
  border: 2px dashed rgb(245 193 90 / 0.55);
  color: #f5c15a;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
}
.lay:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.fill {
  width: 100%;
  min-height: 3rem;
  border-radius: 0.75rem;
  background: #f5c15a;
  color: #1b1400;
  font-weight: 800;
  cursor: pointer;
}
.fill:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.empty {
  border: 1.5px dashed rgb(148 163 184 / 0.5);
  border-radius: 0.75rem;
  padding: 1.25rem 1rem;
  text-align: center;
  font-size: 0.875rem;
  opacity: 0.85;
}
.empty b {
  display: block;
  font-size: 0.95rem;
}

/* PC : cinq grands lits, trois puis deux, et la liste à droite. */
.wide .beds {
  grid-template-columns: repeat(6, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(9rem, 1fr));
  gap: 0.75rem;
  border-radius: 1rem;
  background: #16214a;
  padding: 0.75rem;
}
.wide .bed {
  grid-column: span 2;
  flex-direction: column;
  justify-content: flex-end;
  background: #0d1530;
  padding: 0.6rem;
  gap: 0.35rem;
  text-align: center;
}
.wide .bed:nth-child(4) {
  grid-column: 2 / 4;
}
.wide .bed :deep(.cot) {
  width: 100%;
  max-width: 17rem;
  max-height: 12rem;
  flex: 1;
  min-height: 0;
}
.wide .info,
.wide .wake,
.wide .lay {
  flex: none;
  width: 100%;
}
.side {
  display: flex;
  width: 19rem;
  min-height: 0;
  flex: none;
  flex-direction: column;
  gap: 0.5rem;
}
</style>
