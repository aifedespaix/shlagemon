<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import type { DexShlagemon } from '~/type/shlagemon'
import { ondejeune } from '~/data/characters/ondejeune'
import { getCharacterTrack, getZoneTrack } from '~/data/music'
import { REST_SLOTS } from '~/utils/fatigue'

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

/** Un lit par place : les dormeurs d'abord, puis les lits libres. */
const beds = computed<(DexShlagemon | null)[]>(() => {
  const sleepers = [...fatigue.resting]
  return Array.from({ length: REST_SLOTS }, (_, i) => sleepers[i] ?? null)
})
const freeBeds = computed(() => beds.value.filter(b => !b).length)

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
  audio.playSynthSfx('innBed')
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
function openPicker() {
  picking.value = true
}
function lay(mon: DexShlagemon) {
  const resting = fatigue.rest(mon.id)
  if (resting)
    audio.playSynthSfx('innBed')
  say(resting
    ? 'rest'
    : 'full')
  if (!tired.value.length || !freeBeds.value)
    picking.value = false
}
function wake(mon: DexShlagemon) {
  if (fatigue.release(mon.id)) {
    audio.playSynthSfx('innWake')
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
    :character="ondejeune"
    :create-intro="createIntro"
    :create-outro="createOutro"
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
          <li v-for="(mon, i) in beds" :key="mon?.id ?? `free-${i}`" class="bed">
            <div class="cot" :class="{ free: !mon }">
              <i class="head" /><i class="mat" />
              <div v-if="mon" class="sl">
                <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="object-contain" />
              </div>
              <i class="blanket" />
              <template v-if="mon">
                <span class="zz" aria-hidden="true">z z</span>
              </template>
            </div>
            <template v-if="mon">
              <div class="info">
                <b class="truncate">{{ t(mon.base.name) }}</b>
                <ShlagemonFatigueBar :mon="mon" always compact class="info-bar" />
              </div>
              <button type="button" class="wake" @click="wake(mon)">
                {{ t('components.panel.RestHome.wake') }}
              </button>
            </template>
            <button
              v-else
              type="button"
              class="lay"
              :disabled="!tired.length"
              :aria-label="t('components.panel.RestHome.addAria', { n: i + 1 })"
              @click="openPicker"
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
.cot {
  position: relative;
  width: 5.75rem;
  height: 100%;
  max-height: 4.75rem;
  flex: none;
}
.head {
  position: absolute;
  left: 0;
  bottom: 6%;
  width: 9%;
  height: 72%;
  background: #6d4a3a;
  border-radius: 5px 5px 0 0;
}
.mat {
  position: absolute;
  left: 5%;
  right: 0;
  bottom: 10%;
  height: 26%;
  background: #f2e3bd;
  border-radius: 6px;
}
.blanket {
  position: absolute;
  left: 36%;
  right: 0;
  bottom: 10%;
  height: 32%;
  background: #8a3a55;
  border-top: 3px solid #b05672;
  border-radius: 8px;
}
.sl {
  position: absolute;
  left: 10%;
  bottom: 28%;
  width: 55%;
  height: 70%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  transform: rotate(-7deg);
  transform-origin: bottom;
}
.sl :deep(img) {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}
.cot.free > * {
  opacity: 0.3;
}
.zz {
  position: absolute;
  right: 6%;
  top: 4%;
  color: #f2e3bd;
  font-weight: 800;
  font-size: 0.8rem;
  opacity: 0.7;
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
.wide .cot {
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
@media (prefers-reduced-motion: no-preference) {
  .zz {
    animation: zz 3s ease-in-out infinite;
  }
  .sl {
    animation: breathe 4s ease-in-out infinite;
  }
}
@keyframes zz {
  50% {
    opacity: 1;
    transform: translateY(-4px);
  }
}
@keyframes breathe {
  50% {
    transform: rotate(-7deg) scaleY(1.04);
  }
}
</style>
