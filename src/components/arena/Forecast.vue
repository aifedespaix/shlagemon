<script setup lang="ts">
import type { Forecast } from '~/utils/arenaForecast'

/**
 * Pronostic d'un duel : barre plate (toi en bleu, l'adversaire en rouge, repère au
 * milieu) et verdict. Couleur, icône et mot : jamais la couleur seule.
 */
const props = defineProps<{
  forecast?: Forecast | null
  /** Refus d'un placement (niveau trop bas) : remplace le pronostic. */
  refused?: boolean
  /** Ce que donnerait l'échange en cours de glissement. */
  preview?: boolean
}>()

const { t } = useI18n()

function seconds(n: number) {
  return Number.isFinite(n)
    ? Math.max(1, Math.round(n))
    : '∞'
}
const label = computed(() => props.refused
  ? t('components.arena.Forecast.refused')
  : props.forecast
    ? t(`components.arena.Forecast.${props.forecast.verdict}`)
    : '')
const detail = computed(() => props.forecast && !props.refused
  ? t('components.arena.Forecast.detail', {
      win: seconds(props.forecast.secondsToWin),
      lose: seconds(props.forecast.secondsToLose),
    })
  : '')
</script>

<template>
  <div
    v-tooltip="detail"
    class="forecast"
    :class="[refused ? 'is-lose' : `is-${forecast?.verdict}`, { 'is-preview': preview }]"
    :tabindex="detail ? 0 : undefined"
    :aria-label="detail ? `${label}. ${detail}` : label"
    role="img"
  >
    <span class="bar" aria-hidden="true">
      <span class="fill" :style="{ width: `${refused ? 0 : forecast?.share ?? 0}%` }" />
      <span class="mid" />
    </span>
    <span class="verdict">{{ label }}</span>
  </div>
</template>

<style scoped>
.forecast {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 20px;
  border-radius: 6px;
}
.forecast.is-preview {
  outline: 2px solid rgb(var(--brand-solid));
  outline-offset: 2px;
}
.bar {
  position: relative;
  flex: 1;
  height: 8px;
  border-radius: 99px;
  overflow: hidden;
  background: #ef4444;
}
.fill {
  position: absolute;
  inset: 0 auto 0 0;
  background: #3b82f6;
  transition: width 0.25s ease;
}
.mid {
  position: absolute;
  inset: 0 auto 0 calc(50% - 1px);
  width: 2px;
  background: rgb(255 255 255 / 0.8);
}
.verdict {
  flex: none;
  min-width: 112px;
  text-align: right;
  font-size: 11px;
  font-weight: 800;
}
.is-win .verdict {
  color: #15803d;
}
.is-close .verdict {
  color: #b45309;
}
.is-lose .verdict {
  color: #b91c1c;
}
:global(html.dark .forecast.is-win .verdict) {
  color: #4ade80;
}
:global(html.dark .forecast.is-close .verdict) {
  color: #fbbf24;
}
:global(html.dark .forecast.is-lose .verdict) {
  color: #f87171;
}
</style>
