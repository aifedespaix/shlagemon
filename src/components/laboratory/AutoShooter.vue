<script setup lang="ts">
import type { AutoLevels, AutoTrackId } from '~/utils/autoShooter'
import { storeToRefs } from 'pinia'
import { AUTO_MAX_LEVEL, AUTO_TRACK_IDS, autoChainMax, autoCritChance, autoCritPower, autoDensity, autoInterval, autoPrecision, expectedPerMinute, SURCHARGE_UNLOCK_INVESTED } from '~/utils/autoShooter'

/**
 * Panneau du tireur automatique du laboratoire : cinq pistes achetées en
 * Schlags purs, gain estimé par minute et meilleur achat.
 */
const open = defineModel<boolean>({ required: true })
const audio = useAudioStore()
const { t } = useI18n()
const { fmt } = useNumberFormat()
const game = useGameStore()
const shooter = useAutoShooterStore()
const { levels, enabled, invested, perMinute, multiplier, lastGain } = storeToRefs(shooter)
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
const paybackHours = computed(() => {
  const id = bestTrack.value
  if (!id)
    return null
  return (shooter.costOf(id) ?? 0) / gainOf(id) / 60
})
</script>

<template>
  <UiModal v-model="open" :title="t(`${k}.title`)" size="md">
    <div class="flex flex-col gap-3 text-sm">
      <p class="text-xs opacity-70">
        {{ t(`${k}.intro`) }}
      </p>

      <div class="grid grid-cols-3 gap-2 text-center">
        <div class="rounded-lg bg-slate-100 px-2 py-2 dark:bg-white/10">
          <div class="text-xs opacity-70">
            {{ t(`${k}.stats.rate`) }}
          </div>
          <b>{{ fmt(Math.round(perMinute)) }}</b>
        </div>
        <div class="rounded-lg bg-slate-100 px-2 py-2 dark:bg-white/10">
          <div class="text-xs opacity-70">
            {{ t(`${k}.stats.chain`) }}
          </div>
          <b>×{{ multiplier.toFixed(1) }}</b>
        </div>
        <div class="rounded-lg bg-slate-100 px-2 py-2 dark:bg-white/10">
          <div class="text-xs opacity-70">
            {{ t(`${k}.stats.invested`) }}
          </div>
          <b>{{ fmt(invested) }}</b>
        </div>
      </div>

      <p class="flex items-center justify-between gap-2 rounded-lg bg-slate-100 px-3 py-2 dark:bg-white/10">
        <span class="opacity-70">{{ t(`${k}.balance`) }}</span>
        <UiCurrencyAmount :amount="game.shlagpur" currency="shlagpur" />
      </p>

      <UiCheckBox v-model="enabled" class="flex items-center justify-between">
        {{ t(`${k}.enabled`) }}
      </UiCheckBox>

      <p v-if="lastGain > 0" class="text-xs opacity-70">
        {{ t(`${k}.last`, { n: fmt(lastGain) }) }}
      </p>

      <section
        v-for="id in AUTO_TRACK_IDS"
        :key="id"
        class="flex items-center gap-3 border rounded-xl bg-white p-3 dark:bg-slate-900"
        :class="id === bestTrack ? 'border-fuchsia-400' : ''"
      >
        <div class="min-w-0 flex-1">
          <div class="flex items-baseline justify-between gap-2">
            <b>{{ t(`${k}.tracks.${id}.name`) }}</b>
            <span class="text-xs opacity-70">{{ levels[id] }}/{{ AUTO_MAX_LEVEL }}</span>
          </div>
          <p class="text-xs opacity-70">
            {{ t(`${k}.tracks.${id}.hint`) }}
          </p>
          <p class="mt-0.5 text-xs">
            {{ effect(id, levels[id]) }}
            <template v-if="levels[id] < AUTO_MAX_LEVEL">
              →
              <b>{{ effect(id, levels[id] + 1) }}</b>
            </template>
          </p>
          <div class="mt-1 flex gap-0.5">
            <i
              v-for="n in AUTO_MAX_LEVEL"
              :key="n"
              class="h-1.5 w-3 rounded-sm"
              :class="n <= levels[id] ? 'bg-fuchsia-500' : 'bg-slate-200 dark:bg-white/15'"
            />
          </div>
        </div>
        <UiButton
          v-if="shooter.costOf(id) !== null"
          type="valid"
          size="sm"
          :disabled="!shooter.canBuy(id)"
          @click="upgrade(id)"
        >
          {{ fmt(shooter.costOf(id) ?? 0) }}
        </UiButton>
        <span v-else class="text-xs font-semibold opacity-70">{{ t(`${k}.max`) }}</span>
      </section>

      <p v-if="bestTrack && paybackHours !== null" class="text-xs opacity-70">
        {{ t(`${k}.best`, { track: t(`${k}.tracks.${bestTrack}.name`), h: paybackHours.toFixed(1) }) }}
      </p>
      <p class="text-xs opacity-70">
        {{ shooter.surchargeUnlocked ? t(`${k}.surchargeHint`) : t(`${k}.surchargeLocked`, { n: fmt(SURCHARGE_UNLOCK_INVESTED) }) }}
      </p>
      <p class="text-xs opacity-70">
        {{ shooter.passivePerMinute > 0 ? t(`${k}.passive`, { n: fmt(Math.round(shooter.passivePerMinute)) }) : t(`${k}.passiveLocked`) }}
      </p>
      <p class="text-xs opacity-70">
        {{ t(`${k}.rules`) }}
      </p>
    </div>
  </UiModal>
</template>
