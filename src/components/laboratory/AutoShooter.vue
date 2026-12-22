<script setup lang="ts">
import type { AutoLevels, AutoTrackId } from '~/utils/autoShooter'
import { storeToRefs } from 'pinia'
import { AUTO_MAX_LEVEL, AUTO_MAX_TOTAL, AUTO_MILESTONES, AUTO_TRACK_IDS, autoChainMax, autoCritChance, autoCritPower, autoDensity, autoInterval, autoPrecision, expectedPerMinute, PASSIVE_SHARE, totalLevels } from '~/utils/autoShooter'

/**
 * Atelier du canon : progression vers le bonus final, paliers tous les dix
 * niveaux et cinq pièces achetées en Schlags purs.
 */
const open = defineModel<boolean>({ required: true })
const audio = useAudioStore()
const { t } = useI18n()
const { fmt } = useNumberFormat()
const game = useGameStore()
const shooter = useAutoShooterStore()
const { levels, perMinute } = storeToRefs(shooter)
const k = 'components.laboratory.AutoShooter'

function upgrade(id: AutoTrackId) {
  if (shooter.buy(id))
    audio.playSynthSfx('lbUpgrade')
}

function effect(id: AutoTrackId, level: number): string {
  switch (id) {
    case 'cadence':
      return t(`${k}.fx.cadence`, {
        s: Math.round(autoInterval(level)),
      })
    case 'precision':
      return t(`${k}.fx.precision`, {
        p: Math.round(autoPrecision(level) * 100),
      })
    case 'density':
      return t(`${k}.fx.density`, {
        n: autoDensity(level).toFixed(1),
      })
    case 'chain':
      return t(`${k}.fx.chain`, {
        x: (1 + autoChainMax(level)).toFixed(1),
      })
    default:
      return t(`${k}.fx.crit`, {
        p: Math.round(autoCritChance(level) * 100),
        x: autoCritPower(level).toFixed(1),
      })
  }
}

function gainOf(id: AutoTrackId): number {
  if (levels.value[id] >= AUTO_MAX_LEVEL)
    return 0
  const next: AutoLevels = { ...levels.value, [id]: levels.value[id] + 1 }
  return expectedPerMinute(next) - perMinute.value
}

/** Piste dont le prochain niveau se rembourse le plus vite. */
const bestTrack = computed<AutoTrackId | null>(() => {
  let best: AutoTrackId | null = null
  let bestRoi = Infinity
  for (const id of AUTO_TRACK_IDS) {
    const cost = shooter.costOf(id)
    const gain = gainOf(id)
    if (cost === null || gain <= 0)
      continue
    if (cost / gain < bestRoi) {
      bestRoi = cost / gain
      best = id
    }
  }
  return best
})

const TRACK_ICONS: Record<AutoTrackId, string> = {
  cadence: 'i-carbon-timer',
  precision: 'i-carbon-center-circle',
  density: 'i-carbon-chart-bubble',
  chain: 'i-carbon-link',
  crit: 'i-carbon-fire',
}

const total = computed(() => totalLevels(levels.value))
const nextMilestone = computed(() => AUTO_MILESTONES.find(m => m.at > total.value) ?? null)
/** Paliers intermédiaires ; le dernier, le bonus final, a sa propre carte. */
const milestones = computed(() => AUTO_MILESTONES.slice(0, -1).map(m => ({
  ...m,
  done: total.value >= m.at,
  next: m === nextMilestone.value,
})))
const finished = computed(() => total.value >= AUTO_MAX_TOTAL)
/** Ce que rapporte le bonus final, pièces au maximum. */
const finalPerMinute = computed(() => {
  const maxed = Object.fromEntries(AUTO_TRACK_IDS.map(id => [id, AUTO_MAX_LEVEL])) as AutoLevels
  return Math.round(expectedPerMinute(maxed) * PASSIVE_SHARE / 10) * 10
})
</script>

<template>
  <UiModal v-model="open" :title="t(`${k}.title`)" size="xl">
    <div class="flex flex-col gap-4 text-sm">
      <section class="flex flex-col gap-3" :aria-label="t(`${k}.progress`)">
        <div class="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
          <div>
            <p class="text-2xl font-bold leading-tight tabular-nums">
              {{ t(`${k}.levels`, { n: total, max: AUTO_MAX_TOTAL }) }}
            </p>
            <p class="opacity-80">
              {{ nextMilestone ? t(`${k}.next`, { n: nextMilestone.at - total, bonus: t(`${k}.milestones.${nextMilestone.id}`) }) : t(`${k}.finished`) }}
            </p>
          </div>
          <div class="flex items-center gap-4">
            <span><b class="text-lg tabular-nums">{{ fmt(Math.round(perMinute)) }}</b> {{ t(`${k}.stats.rate`) }}</span>
            <UiCurrencyAmount :amount="game.shlagpur" currency="shlagpur" />
          </div>
        </div>
        <div
          class="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/15"
          role="progressbar"
          :aria-label="t(`${k}.progress`)"
          :aria-valuenow="total"
          aria-valuemin="0"
          :aria-valuemax="AUTO_MAX_TOTAL"
        >
          <div class="h-full rounded-full bg-brand transition-[width] duration-300 ease-out" :style="{ width: `${total / AUTO_MAX_TOTAL * 100}%` }" />
        </div>

        <ol class="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <li
            v-for="milestone in milestones"
            :key="milestone.id"
            class="flex flex-col gap-0.5 border rounded-xl p-2.5"
            :class="milestone.done ? 'border-transparent bg-brand text-brand-on' : milestone.next ? 'border-brand' : 'border-slate-200 dark:border-white/15'"
          >
            <span class="flex items-center justify-between text-xs opacity-80">
              {{ t(`${k}.milestoneAt`, { n: milestone.at }) }}
              <span v-if="milestone.done" class="i-carbon-checkmark text-base" :aria-label="t(`${k}.obtained`)" />
            </span>
            <span class="font-semibold leading-snug">{{ t(`${k}.milestones.${milestone.id}`) }}</span>
          </li>
        </ol>

        <div
          class="flex items-center gap-3 border rounded-xl p-3"
          :class="finished ? 'border-transparent bg-brand text-brand-on' : 'border-brand bg-brand/10'"
        >
          <span class="i-carbon-trophy shrink-0 text-3xl" :class="finished ? '' : 'text-brand-ink'" aria-hidden="true" />
          <div class="min-w-0 flex-1">
            <p class="text-xs opacity-80">
              {{ t(`${k}.finalAt`, { n: AUTO_MAX_TOTAL }) }}
            </p>
            <p class="text-base font-bold leading-snug">
              {{ t(`${k}.milestones.passive`) }}
            </p>
            <p class="leading-snug opacity-90">
              {{ t(`${k}.finalHint`, { n: fmt(finalPerMinute) }) }}
            </p>
          </div>
          <span v-if="finished" class="i-carbon-checkmark shrink-0 text-2xl" :aria-label="t(`${k}.obtained`)" />
        </div>
      </section>

      <section class="grid gap-2 md:grid-cols-2" :aria-label="t(`${k}.parts`)">
        <article
          v-for="id in AUTO_TRACK_IDS"
          :key="id"
          class="flex flex-col gap-2 border rounded-xl bg-white p-3 dark:bg-slate-900"
          :class="id === bestTrack ? 'border-brand' : 'border-slate-200 dark:border-white/15'"
        >
          <div class="flex items-start gap-3">
            <span class="mt-0.5 shrink-0 text-2xl text-brand-ink" :class="TRACK_ICONS[id]" aria-hidden="true" />
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-x-2">
                <b class="text-base">{{ t(`${k}.tracks.${id}.name`) }}</b>
                <span v-if="id === bestTrack" class="rounded-full bg-brand px-2 text-xs text-brand-on font-semibold leading-5">{{ t(`${k}.bestShort`) }}</span>
              </div>
              <p class="text-xs opacity-75">
                {{ t(`${k}.tracks.${id}.hint`) }}
              </p>
            </div>
            <span class="shrink-0 text-xs tabular-nums opacity-75">{{ levels[id] }}/{{ AUTO_MAX_LEVEL }}</span>
          </div>
          <div class="grid grid-cols-10 gap-0.5" aria-hidden="true">
            <i v-for="n in AUTO_MAX_LEVEL" :key="n" class="h-1.5 rounded-sm" :class="n <= levels[id] ? 'bg-brand' : 'bg-slate-200 dark:bg-white/15'" />
          </div>
          <div class="mt-auto flex items-end justify-between gap-3">
            <div class="min-w-0 leading-snug">
              <p class="opacity-75">
                {{ effect(id, levels[id]) }}
              </p>
              <p v-if="levels[id] < AUTO_MAX_LEVEL" class="font-semibold">
                {{ t(`${k}.then`, { effect: effect(id, levels[id] + 1) }) }}
                <span class="text-brand-ink">+{{ fmt(Math.max(1, Math.round(gainOf(id)))) }} {{ t(`${k}.stats.rate`) }}</span>
              </p>
            </div>
            <UiButton
              v-if="shooter.costOf(id) !== null"
              type="valid"
              size="sm"
              class="shrink-0"
              :disabled="!shooter.canBuy(id)"
              @click="upgrade(id)"
            >
              {{ shooter.canBuy(id) ? t(`${k}.price`, { n: fmt(shooter.costOf(id) ?? 0) }) : t(`${k}.missing`, { n: fmt(Math.ceil((shooter.costOf(id) ?? 0) - game.shlagpur)) }) }}
            </UiButton>
            <span v-else class="shrink-0 font-semibold">{{ t(`${k}.max`) }}</span>
          </div>
        </article>
        <p class="self-center p-3 text-xs leading-relaxed opacity-75">
          {{ t(`${k}.rules`) }}
        </p>
      </section>
    </div>
  </UiModal>
</template>
