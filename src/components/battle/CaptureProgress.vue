<script setup lang="ts">
import type { CaptureState } from '~/utils/captureProgress'
import { CAPTURE_SEGMENT_MS, captureSegments } from '~/utils/captureProgress'

/**
 * Corps de la carte de l'ennemi pendant une tentative de capture : titre de
 * l'étape, barre à 5 segments (lancer, aspiration, 3 secousses) puis résultat en
 * grand. Remplace la jauge de PV tant que la balle est en jeu.
 */
const props = defineProps<{ state: CaptureState }>()
const { t } = useI18n()

const busy = computed(() => ['throw', 'land', 'shake'].includes(props.state.phase))
const segments = computed(() => captureSegments(props.state))
const title = computed(() => {
  const { phase, n } = props.state
  if (phase === 'shake')
    return t('components.battle.CaptureProgress.shake', { n })
  return t(`components.battle.CaptureProgress.${phase === 'land'
    ? 'land'
    : 'throw'}`)
})
</script>

<template>
  <div class="cp" :class="{ ok: state.phase === 'caught', ko: state.phase === 'escape' }" aria-live="polite">
    <template v-if="busy">
      <div class="cp-title">
        <span>{{ title }}</span>
        <span class="dots" aria-hidden="true"><i /><i /><i /></span>
      </div>
      <div
        class="segs"
        role="progressbar"
        :aria-label="t('components.battle.CaptureProgress.label')"
        :aria-valuemin="0"
        :aria-valuemax="5"
        :aria-valuenow="segments.filter(s => s === 'done').length"
      >
        <i v-for="(s, i) in segments" :key="i" :class="s" :style="{ '--ms': `${CAPTURE_SEGMENT_MS[i]}ms` }" />
      </div>
      <div class="cp-steps" aria-hidden="true">
        <span :class="{ cur: state.phase === 'throw' }">{{ t('components.battle.CaptureProgress.stepThrow') }}</span>
        <span :class="{ cur: state.phase === 'land' }">{{ t('components.battle.CaptureProgress.stepLand') }}</span>
        <span :class="{ cur: state.phase === 'shake' }">{{ t('components.battle.CaptureProgress.stepShake') }}</span>
      </div>
    </template>
    <div v-else class="cp-result">
      <span class="ic" :class="state.phase === 'caught' ? 'i-carbon-checkmark' : 'i-carbon-close'" aria-hidden="true" />
      <div>
        <b>{{ state.phase === 'caught' ? t('components.battle.CaptureProgress.caught') : t('components.battle.CaptureProgress.escaped') }}</b>
        <small>{{ state.phase === 'caught' ? t('components.battle.CaptureProgress.caughtSub') : t('components.battle.CaptureProgress.escapedSub') }}</small>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cp {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 64px;
  padding: 8px 10px;
  color: var(--sc-accent-ink);
}
.cp-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 7px;
  font-size: 13px;
  font-weight: 800;
  white-space: nowrap;
}
.dots {
  display: inline-flex;
  gap: 3px;
}
.dots i {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.3;
  animation: cp-dots 1.2s infinite;
}
.dots i:nth-child(2) {
  animation-delay: 0.2s;
}
.dots i:nth-child(3) {
  animation-delay: 0.4s;
}
.segs {
  display: flex;
  gap: 3px;
  height: 10px;
}
.segs i {
  position: relative;
  flex: 1;
  overflow: hidden;
  border-radius: 99px;
  background: color-mix(in srgb, currentColor 18%, transparent);
}
.segs i::after {
  content: '';
  position: absolute;
  inset: 0;
  background: currentColor;
  transform: scaleX(0);
  transform-origin: left;
}
.segs i.done::after,
.segs i.fail::after {
  transform: none;
}
.segs i.active::after {
  animation: cp-fill var(--ms) linear forwards;
}
.segs i.fail::after {
  background: var(--sc-fail);
}
.segs i.skip {
  opacity: 0.4;
  background: repeating-linear-gradient(
    90deg,
    color-mix(in srgb, currentColor 30%, transparent) 0 3px,
    transparent 3px 6px
  );
}
.cp-steps {
  display: flex;
  margin-top: 4px;
  color: var(--sc-fg-muted);
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
}
.cp-steps span:nth-child(1),
.cp-steps span:nth-child(2) {
  flex: 1;
}
.cp-steps span:nth-child(3) {
  flex: 3;
}
.cp-steps .cur {
  color: var(--sc-accent-ink);
}
.cp-result {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 16px;
  font-weight: 800;
  line-height: 1.15;
}
.cp-result small {
  display: block;
  color: var(--sc-fg-muted);
  font-size: 11px;
  font-weight: 600;
}
.ic {
  display: grid;
  flex: none;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  font-size: 20px;
}
.ok .ic {
  background: var(--sc-accent);
  color: rgb(var(--brand-on));
}
.ko {
  color: var(--sc-fail);
}
.ko .ic {
  background: var(--sc-fail);
  color: #fff;
}
@keyframes cp-fill {
  to {
    transform: scaleX(1);
  }
}
@keyframes cp-dots {
  40% {
    opacity: 1;
  }
}
html.reduce-motion .dots i {
  animation: none;
  opacity: 0.6;
}
html.reduce-motion .segs i.active::after {
  animation-duration: 0.01ms;
}
</style>
