<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import type { DexShlagemon } from '~/type/shlagemon'
import { ondejeune } from '~/data/characters/ondejeune'
import { REST_SLOTS } from '~/utils/fatigue'

/**
 * « Au Veau Couché », la chambre d'hôtes d'Ondéjeune : une coupe de la chambre,
 * cinq lits côte à côte. Les Shlagémons fatigués y dorment sous la couverture et
 * récupèrent bien plus vite. Un lit libre ouvre le choix de qui coucher ; sur PC
 * la liste des fatigués reste à droite.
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
    <div class="rest min-h-0 w-full flex flex-1 flex-col gap-3 overflow-y-auto p-1" md="p-2">
      <div class="rest-split">
        <div class="flex flex-col gap-3">
          <section class="scene" :aria-label="t('components.panel.RestHome.roomLabel')">
            <!-- Le mur : fenêtres sur la nuit, enseigne lisible -->
            <div class="wall">
              <i class="win" aria-hidden="true"><b class="moon" /></i>
              <div class="sign" role="img" :aria-label="t('components.panel.RestHome.signAria')">
                <small>{{ t('components.panel.RestHome.signSmall') }}</small>
                <b>{{ t('components.panel.RestHome.title') }}</b>
              </div>
              <i class="win" aria-hidden="true"><b class="moon moon-r" /></i>
            </div>
            <div class="host">
              <div class="avatar">
                <CharacterImage :id="ondejeune.id" :alt="ondejeune.name" class="object-cover object-top" />
              </div>
              <p class="bubble" role="status" aria-live="polite">
                <span class="who">{{ ondejeune.name }}</span>
                {{ quip }}
              </p>
            </div>

            <!-- Les lits -->
            <ul class="beds">
              <li v-for="(mon, i) in beds" :key="mon?.id ?? `free-${i}`" class="bed" :class="{ free: !mon }">
                <div class="bedbox">
                  <i class="head" /><i class="mat" /><i class="pil" />
                  <template v-if="mon">
                    <div class="sl">
                      <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="object-contain" />
                    </div>
                    <span class="zz" aria-hidden="true">z</span>
                    <span class="zz zz-2" aria-hidden="true">z</span>
                  </template>
                  <button
                    v-else
                    type="button"
                    class="plus"
                    :disabled="!tired.length"
                    :aria-label="t('components.panel.RestHome.addAria', { n: i + 1 })"
                    @click="openPicker"
                  >
                    +
                  </button>
                  <i class="blanket" /><i class="leg leg-l" /><i class="leg leg-r" />
                </div>
                <div class="plate">
                  <span class="no">{{ t('components.panel.RestHome.bedN', { n: i + 1 }) }}</span>
                  <template v-if="mon">
                    <b class="truncate">{{ t(mon.base.name) }}</b>
                    <ShlagemonFatigueBar :mon="mon" always compact class="plate-bar" />
                    <button type="button" class="wake" @click="wake(mon)">
                      {{ t('components.panel.RestHome.wake') }}
                    </button>
                  </template>
                  <span v-else class="freeLabel">{{ t('components.panel.RestHome.free') }}</span>
                </div>
              </li>
            </ul>
          </section>

          <!-- Mobile : un bouton ouvre le choix -->
          <UiButton class="pick-btn" size="lg" block :disabled="!tired.length" @click="openPicker">
            {{ tired.length
              ? t('components.panel.RestHome.pickBtn', { n: tired.length }, tired.length)
              : t('components.panel.RestHome.noneBtn') }}
          </UiButton>
        </div>

        <!-- PC : la liste reste à droite -->
        <aside class="side flex flex-col gap-2">
          <div class="flex items-baseline justify-between gap-2">
            <h3 class="font-bold">
              {{ t('components.panel.RestHome.tired') }}
            </h3>
            <span class="text-sm text-gray-500 dark:text-gray-400">{{ freeBeds
              ? t('components.panel.RestHome.freeBeds', { n: freeBeds }, freeBeds)
              : t('components.panel.RestHome.noBeds') }}</span>
          </div>
          <ul v-if="tired.length" class="flex flex-col gap-1.5">
            <ResthomeTiredRow v-for="m in tired" :key="m.id" :mon="m" :full="!freeBeds" @lay="lay" />
          </ul>
          <div v-else class="empty">
            <b>{{ t('components.panel.RestHome.emptyTitle') }}</b>
            {{ t('components.panel.RestHome.noneTired') }}
          </div>
        </aside>
      </div>

      <details class="text-xs text-gray-600 dark:text-gray-300">
        <summary class="min-h-11 flex cursor-pointer items-center">
          {{ t('components.panel.RestHome.rulesTitle') }}
        </summary>
        <p>{{ t('components.panel.RestHome.rules') }}</p>
      </details>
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
  </PanelPoiDialogFlow>
</template>

<style scoped>
.rest {
  container-type: inline-size;
  --n0: #0d1530;
  --n1: #16214a;
  --n2: #233068;
  --n3: #34437f;
  --lamp: #f5c15a;
  --cream: #f2e3bd;
  --wine: #7f1d1d;
  --sheet: #8a3a55;
  --tx: #e8ecfa;
  --tx2: #9fabd0;
  --wood: #6d4a3a;
}
.rest-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 19rem;
  gap: 1rem;
  align-items: start;
}
.side {
  min-width: 0;
}
.pick-btn {
  display: none;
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
.scene {
  background: var(--n1);
  color: var(--tx);
  border-radius: 0.875rem;
  overflow: hidden;
}
.wall {
  height: 7.4rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2.25rem;
}
.win {
  position: relative;
  flex: none;
  width: 5rem;
  height: 4.9rem;
  border: 4px solid var(--n3);
  border-radius: 6px;
  background:
    linear-gradient(var(--n3), var(--n3)) center / 3px 100% no-repeat,
    linear-gradient(var(--n3), var(--n3)) center / 100% 3px no-repeat,
    var(--n0);
}
.moon {
  position: absolute;
  right: 10px;
  top: 9px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--cream);
  box-shadow: -5px -2px 0 0 var(--n0) inset;
}
.moon-r {
  right: auto;
  left: 10px;
}
.sign {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  background: var(--cream);
  color: var(--wine);
  border: 3px solid var(--wine);
  border-radius: 8px;
  box-shadow: 0 0 0 3px var(--cream) inset;
  padding: 0.4rem 1.4rem 0.45rem;
}
.sign small {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  opacity: 0.8;
}
.sign b {
  font-size: clamp(1.2rem, 5cqw, 2.1rem);
  font-weight: 800;
  letter-spacing: 0.06em;
  line-height: 1.05;
  text-transform: uppercase;
}
.host {
  display: flex;
  align-items: flex-end;
  gap: 0.6rem;
  padding: 0 0.75rem 0.75rem;
}
.avatar {
  width: 3.5rem;
  height: 3.5rem;
  flex: none;
  overflow: hidden;
  border-radius: 50%;
  border: 2px solid var(--lamp);
  background: var(--n1);
}
.bubble {
  flex: 1;
  margin: 0;
  background: rgb(255 255 255 / 0.1);
  border: 1px solid rgb(255 255 255 / 0.14);
  border-radius: 14px 14px 14px 4px;
  padding: 0.55rem 0.75rem;
  font-size: 0.85rem;
}
.who {
  display: block;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--lamp);
}
.beds {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  margin: 0;
  list-style: none;
  background: var(--n0);
  padding: 0.9rem 0.6rem 0.75rem;
  border-top: 6px solid var(--n2);
}
.bed {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 0 0.3rem;
  min-width: 0;
}
.bedbox {
  position: relative;
  width: 100%;
  height: 9.4rem;
}
.head {
  position: absolute;
  left: 0;
  bottom: 22px;
  width: 12%;
  height: 76px;
  background: var(--wood);
  border-radius: 6px 6px 0 0;
}
.mat {
  position: absolute;
  left: 6%;
  right: 0;
  bottom: 22px;
  height: 34px;
  background: var(--cream);
  border-radius: 6px;
  z-index: 1;
  opacity: 0.92;
}
.pil {
  position: absolute;
  left: 9%;
  bottom: 50px;
  width: 26%;
  height: 14px;
  background: #fff;
  border-radius: 7px;
  z-index: 1;
}
.blanket {
  position: absolute;
  left: 30%;
  right: 0;
  bottom: 22px;
  height: 40px;
  background: var(--sheet);
  border-radius: 8px 8px 6px 6px;
  border-top: 3px solid #b05672;
  z-index: 3;
}
.leg {
  position: absolute;
  bottom: 0;
  width: 6px;
  height: 22px;
  background: var(--wood);
}
.leg-l {
  left: 8%;
}
.leg-r {
  right: 3%;
}
.sl {
  position: absolute;
  left: 12%;
  bottom: 44px;
  width: 62%;
  z-index: 2;
  transform: rotate(-6deg);
  filter: saturate(0.85) brightness(0.92);
}
.free .mat,
.free .blanket {
  opacity: 0.28;
}
.free .pil {
  opacity: 0.4;
}
.plus {
  position: absolute;
  left: 50%;
  top: 38%;
  transform: translate(-50%, -50%);
  z-index: 5;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 50%;
  border: 2px dashed var(--lamp);
  background: rgb(245 193 90 / 0.12);
  color: var(--lamp);
  font-size: 1.5rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.plus:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.plate {
  width: 100%;
  min-height: 3.2rem;
  margin-top: 0.4rem;
  font-size: 0.75rem;
  color: var(--tx);
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.plate b {
  font-size: 0.85rem;
}
.no {
  color: var(--lamp);
  font-weight: 800;
  font-size: 0.7rem;
}
.freeLabel {
  color: var(--tx2);
  font-weight: 600;
  font-size: 0.85rem;
}
.plate-bar {
  color: var(--tx2);
}
.wake {
  margin-top: 0.35rem;
  min-height: 2.25rem;
  width: 100%;
  border-radius: 0.6rem;
  border: 1px solid rgb(255 255 255 / 0.25);
  background: rgb(255 255 255 / 0.12);
  color: var(--tx);
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}
.wake:hover {
  background: rgb(255 255 255 / 0.2);
}
.zz {
  position: absolute;
  right: 4px;
  top: 14px;
  z-index: 4;
  font-weight: 800;
  color: var(--cream);
  animation: zz 3s ease-in-out infinite;
}
.zz-2 {
  right: 20px;
  top: 30px;
  font-size: 0.7rem;
  animation-delay: 1.3s;
}
@keyframes zz {
  0%,
  100% {
    opacity: 0.15;
    transform: translateY(4px);
  }
  50% {
    opacity: 1;
    transform: translateY(-4px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .zz {
    animation: none;
    opacity: 0.8;
  }
}
@container (max-width: 760px) {
  .rest-split {
    grid-template-columns: 1fr;
  }
  .side {
    display: none;
  }
  .pick-btn {
    display: inline-flex;
  }
  .wall {
    height: 6.2rem;
    gap: 1.25rem;
  }
  .win {
    width: 3.75rem;
    height: 3.75rem;
  }
  .beds {
    grid-template-columns: 1fr 1fr;
    row-gap: 0.9rem;
  }
  .wake {
    min-height: 2.75rem;
  }
  .bed:nth-child(5) {
    grid-column: 1 / -1;
    justify-self: center;
    width: 50%;
  }
}
</style>
