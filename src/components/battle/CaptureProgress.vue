<script setup lang="ts">
import type { CaptureState } from '~/utils/captureProgress'
import { CAPTURE_SEGMENT_MS, captureSegments } from '~/utils/captureProgress'

/**
 * Panneau de la carte de l'ennemi pendant une tentative de capture : titre de
 * l'étape et barre à 5 segments (lancer, aspiration, 3 secousses), puis résultat.
 * Posé par-dessus la jauge et les PV : il doit tenir dans leur hauteur.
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
        {{ title }}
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
  overflow: hidden;
  padding: 0 10px;
  color: var(--sc-accent-ink);
}
.cp-title {
  margin-bottom: 4px;
  font-size: 12px;
  font-weight: 800;
  line-height: 15px;
  white-space: nowrap;
}
.segs {
  display: flex;
  gap: 3px;
  height: 8px;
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
.cp-result {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 800;
  line-height: 1.15;
}
.cp-result small {
  display: block;
  color: var(--sc-fg-muted);
  font-size: 10px;
  font-weight: 600;
}
.ic {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  font-size: 16px;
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
@container scene (min-width: 700px) {
  .cp-title {
    font-size: 13px;
  }
  .cp-result {
    font-size: 15px;
  }
  .cp-result small {
    font-size: 11px;
  }
}
html.reduce-motion .segs i.active::after {
  animation-duration: 0.01ms;
}
</style>
