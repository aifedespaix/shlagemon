<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import type { DexShlagemon } from '~/type/shlagemon'
import { ondejeune } from '~/data/characters/ondejeune'
import { REST_SLOTS } from '~/utils/fatigue'

/**
 * « Au Veau Couché », la chambre d'hôtes d'Ondéjeune : les Shlagémons fatigués
 * y dorment, un lit chacun, et se reposent bien plus vite qu'à l'air libre.
 */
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

/** Dans la salle : les fatigués, les plus cuits d'abord. */
const tired = computed(() => dex.shlagemons
  .filter(m => !m.resting && !m.busy && fatigue.levelOf(m) >= 1)
  .sort((a, b) => fatigue.levelOf(b) - fatigue.levelOf(a)))

function lay(mon: DexShlagemon) {
  say(fatigue.rest(mon.id)
    ? 'rest'
    : 'full')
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
    <div class="rest min-h-0 w-full flex flex-1 flex-col gap-3 overflow-y-auto p-1 [&>*]:shrink-0" md="p-2">
      <!-- La chambre : nuit, fenêtre, lune -->
      <section class="room overflow-hidden rounded-2xl" :aria-label="t('components.panel.RestHome.roomLabel')">
        <svg viewBox="0 0 600 120" class="block h-24 w-full" preserveAspectRatio="xMidYMid slice" role="img" :aria-label="t('components.panel.RestHome.signAria')">
          <rect width="600" height="120" fill="#1e2a4a" />
          <rect x="40" y="16" width="120" height="80" rx="6" fill="#0f172a" stroke="#475a8a" stroke-width="4" />
          <path d="M100 16v80M40 56h120" stroke="#475a8a" stroke-width="3" />
          <circle cx="128" cy="38" r="12" fill="#f4e4b8" />
          <circle cx="134" cy="34" r="11" fill="#0f172a" />
          <g fill="#f4e4b8"><circle cx="64" cy="34" r="2" /><circle cx="86" cy="76" r="1.6" /><circle cx="138" cy="78" r="2" /></g>
          <rect x="220" y="14" width="340" height="44" rx="4" fill="#f4e4b8" stroke="#7f1d1d" stroke-width="3" />
          <text x="390" y="44" text-anchor="middle" fill="#7f1d1d" style="font-size: 24px; font-weight: 800; letter-spacing: 2px">AU VEAU COUCHÉ</text>
          <rect y="100" width="600" height="20" fill="#34416b" />
        </svg>
        <div class="flex items-start gap-2 p-2">
          <div class="h-16 w-16 shrink-0 overflow-hidden border-2 border-indigo-300/60 rounded-full bg-indigo-950">
            <CharacterImage :id="ondejeune.id" :alt="ondejeune.name" class="object-cover object-top" />
          </div>
          <p class="flex-1 rounded-2xl rounded-tl-none bg-white/10 px-3 py-2 text-sm" role="status" aria-live="polite">
            <span class="sr-only">{{ ondejeune.name }} :</span>
            {{ quip }}
          </p>
        </div>

        <!-- Les lits -->
        <ul class="grid gap-2 p-2" style="grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr))">
          <li v-for="(mon, i) in beds" :key="mon?.id ?? `free-${i}`" class="bed" :class="mon ? 'bed-taken' : 'bed-free'">
            <template v-if="mon">
              <div class="relative h-16 flex items-center justify-center">
                <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" class="sleeper h-14 w-14 object-contain" />
                <span class="zzz absolute right-2 top-0 text-lg font-extrabold" aria-hidden="true">z</span>
                <span class="zzz zzz-2 absolute right-6 top-3 text-sm font-extrabold" aria-hidden="true">z</span>
              </div>
              <div class="blanket" aria-hidden="true" />
              <p class="mt-1 truncate text-sm font-semibold">
                {{ t(mon.base.name) }}
              </p>
              <ShlagemonFatigueBar :mon="mon" always class="bed-bar" />
              <UiButton size="sm" variant="outline" class="mt-1 w-full" @click="wake(mon)">
                {{ t('components.panel.RestHome.wake') }}
              </UiButton>
            </template>
            <template v-else>
              <div class="h-16 flex items-center justify-center opacity-60">
                <span class="i-mdi:bed-empty h-10 w-10" aria-hidden="true" />
              </div>
              <p class="mt-1 text-center text-sm opacity-75">
                {{ t('components.panel.RestHome.freeBed') }}
              </p>
            </template>
          </li>
        </ul>
      </section>

      <!-- Dans la salle : ceux qui piquent du nez -->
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
        <p>{{ t('components.panel.RestHome.rules') }}</p>
      </details>
    </div>
  </PanelPoiDialogFlow>
</template>

<style scoped>
.room {
  background: #1e2a4a;
  color: #e5e9f5;
}
.bed {
  display: flex;
  flex-direction: column;
  border-radius: 0.75rem;
  padding: 0.5rem;
}
.bed-taken {
  background: #2c3a63;
  border: 2px solid #475a8a;
  border-top: 6px solid #7c8fc4;
}
.bed-free {
  border: 2px dashed #475a8a;
}
.blanket {
  height: 0.5rem;
  margin-top: 0.25rem;
  border-radius: 0.25rem;
  background: #7c3a4a;
}
.sleeper {
  opacity: 0.85;
}
.zzz {
  color: #cbd5f5;
  animation: zzz 3s ease-in-out infinite;
}
.zzz-2 {
  animation-delay: 1.4s;
}
.bed-bar {
  color: #e5e9f5;
}
@keyframes zzz {
  0%,
  100% {
    opacity: 0.2;
    transform: translateY(4px);
  }
  50% {
    opacity: 1;
    transform: translateY(-4px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .zzz {
    animation: none;
    opacity: 0.8;
  }
}
</style>
