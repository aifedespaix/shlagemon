<script setup lang="ts">
import type { ActiveEffect } from '~/type/effect'
import { formatDuration } from '~/utils/formatDuration'

/**
 * Potions passives actives, en icônes seules sur la carte du joueur.
 * Le fond de chaque pastille se vide au rythme du temps restant ; la durée
 * n'apparaît qu'en infobulle (survol / appui), et en chiffre dans les 10 dernières secondes.
 */
const props = defineProps<{ effects: readonly ActiveEffect[] }>()

const DEFAULT_TOTAL = 600000
const LAST_MS = 10000

// Classes écrites en dur pour que UnoCSS les génère.
const GLYPHS: Record<ActiveEffect['type'], string> = {
  attack: 'i-carbon-arrow-up',
  defense: 'i-carbon-security',
  vitality: 'i-carbon-favorite-filled',
  xp: 'i-carbon-star-filled',
  capture: 'i-carbon-radio-button-checked',
  heal: 'i-carbon-add-filled',
}

const { t } = useI18n()
const now = ref(Date.now())
const { pause, resume } = useIntervalFn(() => (now.value = Date.now()), 1000, { immediate: false })
watch(() => props.effects.length > 0, (active) => {
  if (active) {
    now.value = Date.now()
    resume()
  }
  else {
    pause()
  }
}, { immediate: true })
onUnmounted(pause)

const items = computed(() => props.effects
  .map((e) => {
    if (e.permanent) {
      // Potion d'adversaire : pas de minuteur, fond plein, infobulle sans durée.
      return {
        id: e.id,
        type: e.type,
        icon: e.icon ?? 'i-game-icons:magic-potion',
        remaining: Infinity,
        fraction: 1,
        last: false,
        seconds: 0,
        tooltip: t(`components.battle.EffectChips.${e.type}Fixed`, { percent: e.percent, count: e.amount ?? 1 }),
      }
    }
    const remaining = Math.max(0, e.expiresAt - now.value)
    const total = Math.max(e.total ?? DEFAULT_TOTAL, remaining, 1)
    return {
      id: e.id,
      type: e.type,
      icon: e.icon ?? 'i-game-icons:magic-potion',
      remaining,
      fraction: Math.min(1, remaining / total),
      last: remaining <= LAST_MS,
      seconds: Math.ceil(remaining / 1000),
      tooltip: t(`components.battle.EffectChips.${e.type}`, {
        percent: e.percent,
        remaining: formatDuration(remaining),
      }),
    }
  })
  .filter(i => i.remaining > 0))
</script>

<template>
  <div v-if="items.length" class="fx-row" role="list">
    <button
      v-for="i in items"
      :key="i.id"
      v-tooltip="i.tooltip"
      type="button"
      role="listitem"
      class="fx"
      :class="[`fx-${i.type}`, { last: i.last }]"
      :style="{ '--f': `${(i.fraction * 100).toFixed(1)}%` }"
      :aria-label="i.tooltip"
      @click.stop
    >
      <i class="fill" aria-hidden="true" />
      <b v-if="i.last" class="secs" aria-hidden="true">{{ i.seconds }}</b>
      <template v-else>
        <span class="icon" :class="i.icon" aria-hidden="true" />
        <span class="glyph" :class="GLYPHS[i.type]" aria-hidden="true" />
      </template>
    </button>
  </div>
</template>

<style scoped>
.fx-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.fx {
  --c: #f97316;
  position: relative;
  display: grid;
  flex: none;
  place-items: center;
  width: 30px;
  height: 22px;
  overflow: hidden;
  border-radius: 6px;
  color: var(--c);
  background: color-mix(in srgb, var(--c) 14%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 42%, transparent);
  cursor: help;
}
/* Zone de toucher élargie sans changer la taille visuelle. */
.fx::after {
  content: '';
  position: absolute;
  inset: -5px -2px;
}
.fx:focus-visible {
  outline: 3px solid rgb(var(--brand-solid));
  outline-offset: 1px;
}
.fill {
  position: absolute;
  inset: 0 auto 0 0;
  width: var(--f);
  background: color-mix(in srgb, var(--c) 40%, transparent);
  transition: width 1s linear;
}
.icon {
  position: relative;
  width: 18px;
  height: 18px;
}
/* Repère non coloré (daltonisme) : petit symbole par stat, coin bas-droit. */
.glyph {
  position: absolute;
  right: 2px;
  bottom: 1px;
  width: 8px;
  height: 8px;
  color: var(--sc-fg);
  opacity: 0.9;
}
.secs {
  position: relative;
  font-size: 12px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: var(--sc-fg);
}
.fx.last {
  animation: fx-blink 0.9s steps(2, jump-none) infinite;
}
.fx-attack {
  --c: #f97316;
}
.fx-defense {
  --c: #3b82f6;
}
.fx-vitality {
  --c: #8b5cf6;
}
.fx-xp {
  --c: #16a34a;
}
.fx-capture {
  --c: #14b8a6;
}
.fx-heal {
  --c: #db2777;
}
html.dark .fx-attack {
  --c: #fb923c;
}
html.dark .fx-defense {
  --c: #60a5fa;
}
html.dark .fx-vitality {
  --c: #a78bfa;
}
html.dark .fx-xp {
  --c: #4ade80;
}
html.dark .fx-capture {
  --c: #2dd4bf;
}
html.dark .fx-heal {
  --c: #f472b6;
}
@keyframes fx-blink {
  50% {
    opacity: 0.45;
  }
}
@container scene (min-width: 700px) {
  .fx {
    width: 34px;
    height: 24px;
  }
}
html.reduce-motion .fill {
  transition: none;
}
html.reduce-motion .fx.last {
  animation: none;
  box-shadow: inset 0 0 0 2px #dc2626;
}
</style>
