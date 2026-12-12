<script setup lang="ts">
import { useSwipeHandle } from '~/composables/useSwipeHandle'
import { HAPTIC, vibrate } from '~/utils/haptics'

/**
 * Thin recap strip shown while a fight runs hidden behind a tool (mobile
 * sheet) or the map: it keeps both HP bars in sight. On mobile, in a village,
 * it names the village and the progress made there. A single button brings
 * the game back (tap, or a drag down like the panel title bars).
 */

const { t } = useI18n()
const layout = useLayoutStore()
const hud = useBattleHudStore()
const mainPanel = useMainPanelStore()
const zoneStore = useZoneStore()
/** Village recap: its name and the progress of the player there. */
const isVillage = computed(() => !mainPanel.isBattle)
const { objectives, doneCount, percent: villagePercent } = useVillageProgress()

const state = computed(() => hud.current)
const player = computed(() => state.value?.player ?? null)
const enemy = computed(() => state.value?.enemy ?? null)

const kind = computed<'pause' | 'capture' | 'defeat' | 'victory' | 'danger' | 'fight'>(() => {
  const s = state.value
  if (!s)
    return 'pause'
  if (s.capturing)
    return 'capture'
  if (s.player.hp <= 0)
    return 'defeat'
  if (s.enemy.hp <= 0)
    return 'victory'
  if (s.player.hp / s.player.maxHp < 0.25)
    return 'danger'
  return 'fight'
})

function percent(side: { hp: number, maxHp: number } | null): number {
  if (!side || side.maxHp <= 0)
    return 0
  return Math.max(0, Math.min(100, (side.hp / side.maxHp) * 100))
}

const playerText = computed(() => kind.value === 'defeat'
  ? t('components.layout.FightStrip.ko')
  : player.value
    ? `${Math.max(0, Math.ceil(player.value.hp))}/${player.value.maxHp}`
    : '')
const enemyText = computed(() => {
  if (kind.value === 'capture')
    return t('components.layout.FightStrip.capture')
  if (kind.value === 'victory')
    return t('components.layout.FightStrip.defeated')
  return enemy.value
    ? `${Math.max(0, Math.ceil(enemy.value.hp))}/${enemy.value.maxHp}`
    : ''
})

const label = computed(() => {
  const p = player.value
  const e = enemy.value
  const parts = [
    t('components.layout.FightStrip.back'),
  ]
  if (p) {
    parts.push(t('components.layout.FightStrip.hp', {
      name: t(p.mon.base.name),
      hp: Math.max(0, Math.ceil(p.hp)),
      max: p.maxHp,
    }))
  }
  if (e) {
    parts.push(t('components.layout.FightStrip.hp', {
      name: t(e.mon.base.name),
      hp: Math.max(0, Math.ceil(e.hp)),
      max: e.maxHp,
    }))
  }
  else {
    parts.push(t('components.layout.FightStrip.noEnemy'))
  }
  return parts.join('. ')
})

/** Announced once per change of state, never on each hit. */
const announce = computed(() => {
  switch (kind.value) {
    case 'danger': return t('components.layout.FightStrip.danger')
    case 'defeat': return t('components.layout.FightStrip.ko')
    case 'victory': return t('components.layout.FightStrip.defeated')
    case 'capture': return t('components.layout.FightStrip.capture')
    case 'pause': return t('components.layout.FightStrip.noEnemy')
    default: return ''
  }
})

function back(): void {
  vibrate(HAPTIC.commit)
  layout.backToGame()
}

const swipe = useSwipeHandle({
  enabled: () => true,
  allowed: () => ['down'],
  onSwipe: () => layout.backToGame(),
})

const dragStyle = computed(() => swipe.dragging.value
  ? {
      transform: `translateY(${Math.max(0, Math.min(40, swipe.offset.value * 0.6))}px)`,
      transition: 'none',
    }
  : undefined)
</script>

<template>
  <div
    class="fight-strip grid grid-cols-[1fr_2.75rem_1fr] h-11 touch-none items-center gap-2 border border-gray-200 rounded bg-gray-50 px-2 dark:border-gray-700 dark:bg-gray-800"
    :class="[isVillage ? 'is-village' : `is-${kind}`, { 'is-armed': swipe.armedDirection.value }]"
    :style="dragStyle"
    v-on="swipe.handlers"
  >
    <template v-if="isVillage">
      <div class="side min-w-0 flex items-center gap-1.5 text-[12px]">
        <span class="i-carbon:location-filled h-4 w-4 flex-none text-brand-ink" aria-hidden="true" />
        <span class="truncate text-gray-900 font-semibold dark:text-gray-100">{{ t(zoneStore.current.name) }}</span>
      </div>
      <button
        type="button"
        class="back relative h-9 w-11 flex items-center justify-center justify-self-center rounded-xl focus-visible:outline-none"
        :aria-label="t('components.layout.FightStrip.backVillage', { village: t(zoneStore.current.name) })"
        :title="t('components.layout.FightStrip.backVillage', { village: t(zoneStore.current.name) })"
        @click="back"
      >
        <div class="i-carbon:home h-5 w-5" aria-hidden="true" />
      </button>
      <div v-if="objectives.length" class="side min-w-0 flex items-center justify-end gap-1.5 text-[11px]">
        <span class="truncate text-gray-500 dark:text-gray-400">{{ t('components.layout.FightStrip.progress') }}</span>
        <span class="flex-none font-bold tabular-nums">{{ doneCount }}/{{ objectives.length }}</span>
        <span class="h-1 w-10 flex-none overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden="true">
          <span class="block h-full rounded-full bg-emerald-500" :style="{ width: `${villagePercent}%` }" />
        </span>
      </div>
      <span v-else />
    </template>
    <template v-else>
    <div class="side min-w-0 flex items-center gap-1.5">
      <div v-if="player" class="side-sprite h-7 w-7 flex-none" :class="{ 'is-ko': kind === 'defeat' }">
        <ShlagemonImage :id="player.mon.base.id" :shiny="player.mon.isShiny" :widths="[128, 256]" class="object-contain" />
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex items-baseline justify-between gap-1 text-[11px] leading-3">
          <span class="truncate text-gray-900 font-semibold dark:text-gray-100">{{ player ? t(player.mon.base.name) : '' }}</span>
          <span class="hp flex-none tabular-nums" :class="kind === 'defeat' ? 'text-red-500 font-bold' : kind === 'danger' ? 'text-amber-500 font-bold' : 'text-gray-500 dark:text-gray-400'">{{ playerText }}</span>
        </div>
        <div class="mt-0.5 h-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
          <div class="h-full rounded-full bg-blue-500 transition-[width] duration-300" :style="{ width: `${percent(player)}%` }" />
        </div>
      </div>
    </div>

    <button
      type="button"
      class="back relative h-9 w-11 flex items-center justify-center justify-self-center rounded-xl focus-visible:outline-none"
      :aria-label="label"
      :title="t('components.layout.FightStrip.back')"
      @click="back"
    >
      <div class="i-game-icons:crossed-swords h-5 w-5" aria-hidden="true" />
      <span class="strip-ring" aria-hidden="true" />
    </button>

    <div class="side min-w-0 flex flex-row-reverse items-center gap-1.5">
      <div v-if="enemy" class="side-sprite h-7 w-7 flex-none" :class="{ 'is-gone': kind === 'victory' }">
        <ShlagemonImage :id="enemy.mon.base.id" :shiny="enemy.mon.isShiny" :widths="[128, 256]" class="object-contain" />
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex flex-row-reverse items-baseline justify-between gap-1 text-[11px] leading-3">
          <span class="truncate text-gray-900 font-semibold dark:text-gray-100" :class="{ 'opacity-60 font-normal': !enemy }">{{ enemy ? t(enemy.mon.base.name) : t('components.layout.FightStrip.noEnemy') }}</span>
          <span class="hp flex-none tabular-nums" :class="kind === 'victory' || kind === 'capture' ? 'text-brand-ink font-bold' : 'text-gray-500 dark:text-gray-400'">{{ enemyText }}</span>
        </div>
        <div class="mt-0.5 h-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
          <div class="h-full rounded-full bg-red-500 transition-[width] duration-300" :style="{ width: `${kind === 'victory' ? 0 : percent(enemy)}%` }" />
        </div>
      </div>
    </div>

    </template>
    <span v-if="!isVillage" class="sr-only" role="status" aria-live="polite">{{ announce }}</span>
  </div>
</template>

<style scoped>
.fight-strip {
  position: relative;
}
/* Thin state line along the bottom edge. */
.fight-strip::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  border-radius: 0 0 4px 4px;
  background: transparent;
}
.is-danger::after {
  background: rgb(245 158 11);
  animation: strip-soft 1.8s ease-in-out infinite;
}
.is-defeat::after {
  background: rgb(239 68 68);
}
.is-capture::after,
.is-victory::after {
  background: rgb(var(--brand-500));
}
.is-pause::after {
  background: repeating-linear-gradient(90deg, rgb(148 163 184) 0 6px, transparent 6px 12px);
}
.is-armed {
  box-shadow: 0 0 0 2px rgb(var(--brand-500) / 0.8);
}
/*
 * Flat button on the theme tokens: solid brand fill (light violet with dark ink
 * in dark mode), 44 px wide, 36 px tall, touch target grown to 44 px.
 */
.back {
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
  border: 1px solid color-mix(in srgb, rgb(var(--brand-solid)) 70%, black);
  transition:
    background-color 0.14s ease,
    transform 0.12s ease;
}
.back::before {
  content: '';
  position: absolute;
  inset: -0.25rem 0;
}
.back:hover {
  background: color-mix(in srgb, rgb(var(--brand-solid)) 88%, black);
}
.back:active {
  transform: scale(0.94);
  background: color-mix(in srgb, rgb(var(--brand-solid)) 80%, black);
}
.back:focus-visible {
  outline: 2px solid rgb(var(--brand-ink));
  outline-offset: 2px;
}
.strip-ring {
  display: none;
}
.is-capture .back .strip-ring {
  display: block;
  position: absolute;
  inset: -3px;
  border: 2px solid rgb(var(--brand-solid));
  border-radius: 0.9rem;
  animation: strip-ring 1.1s ease-out infinite;
}
.side-sprite.is-ko {
  filter: grayscale(1);
  opacity: 0.55;
}
.side-sprite.is-gone {
  opacity: 0.15;
  filter: grayscale(1);
}
@keyframes strip-soft {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}
@keyframes strip-ring {
  0% {
    opacity: 0.9;
    transform: scale(0.96);
  }
  100% {
    opacity: 0;
    transform: scale(1.18);
  }
}
@media (prefers-reduced-motion: reduce) {
  .is-danger::after,
  .is-capture .back .strip-ring {
    animation: none;
  }
  .back,
  .back:active {
    transition: none;
    transform: none;
  }
}
</style>

<style>
/* Dark theme: lighter edge and lighter hover/press instead of darker. */
html.dark .fight-strip .back {
  border-color: color-mix(in srgb, rgb(var(--brand-solid)) 75%, white);
}
html.dark .fight-strip .back:hover {
  background: color-mix(in srgb, rgb(var(--brand-solid)) 88%, white);
}
html.dark .fight-strip .back:active {
  background: color-mix(in srgb, rgb(var(--brand-solid)) 80%, white);
}
html.reduce-motion .fight-strip .back,
html.reduce-motion .fight-strip .back:active {
  transition: none;
  transform: none;
}
html.reduce-motion .fight-strip .strip-ring,
html.reduce-motion .fight-strip.is-danger::after {
  animation: none;
}
</style>
