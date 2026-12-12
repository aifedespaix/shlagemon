<script setup lang="ts">
import { useSwipeHandle } from '~/composables/useSwipeHandle'

/**
 * Thin recap strip shown while a fight runs hidden behind a tool (mobile
 * sheet) or the map: it keeps both HP bars in sight. On mobile, in a village,
 * it names the village and the progress made there. The central button of the
 * app bar, drawn in front of it, brings the game back; so does a drag down
 * like on the panel title bars.
 */

const { t } = useI18n()
const layout = useLayoutStore()
const ui = useUIStore()
const hud = useBattleHudStore()
const mainPanel = useMainPanelStore()
const zoneStore = useZoneStore()
/** Village recap: its name and the progress of the player there. */
const isVillage = computed(() => !mainPanel.isBattle)
/** Village or laboratory alone on screen: same zone bar as a fight, progress on the right. */
const atVillage = computed(() => isVillage.value && layout.tools.length === 0)
const { objectives, doneCount, percent: villagePercent } = useVillageProgress()

const shlagedex = useShlagedexStore()
const progress = useZoneProgressStore()
const zoneMonsModal = useZoneMonsModalStore()

/** Game alone in a wild fight: the strip is the zone bar (travel, zone dex, victories). */
const isZone = computed(() => layout.tools.length === 0)
const wins = computed(() => progress.getWins(zoneStore.current.id))
const hasAllZoneMons = computed(() => {
  const list = zoneStore.current.shlagemons
  if (!list?.length)
    return true
  return list.every(base => shlagedex.shlagemons.some(mon => mon.base.id === base.id))
})

/** Desktop: the map hides the scene, so the strip carries the way back to it. */
const showBack = computed(() => !ui.isMobile && layout.mapOpen)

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
  const parts: string[] = []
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

const swipe = useSwipeHandle({
  enabled: () => !isZone.value,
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
    class="fight-strip grid h-11 touch-none items-center gap-2 border border-gray-200 rounded bg-gray-50 px-2 dark:border-gray-700 dark:bg-gray-800"
    :class="[isZone ? 'grid-cols-1' : showBack ? 'grid-cols-[1fr_auto_1fr]' : 'grid-cols-[1fr_3.25rem_1fr]', isZone ? 'is-zone' : isVillage ? 'is-village' : `is-${kind}`, { 'is-armed': swipe.armedDirection.value }]"
    :style="dragStyle"
    role="group"
    :aria-label="isVillage ? t(zoneStore.current.name) : label"
    v-on="swipe.handlers"
  >
    <template v-if="isZone">
      <!-- Same bar in a fight, a village and a lab: back arrow far left, forward far right, name in the middle. -->
      <ZoneStepper class="zone-stepper-bar min-w-0 text-[12px]">
        <template v-if="!atVillage" #left>
          <button
            type="button"
            class="zone-dex relative h-8 w-8 flex flex-none items-center justify-center"
            :aria-label="t('components.layout.FightStrip.zoneMons')"
            :title="t('components.layout.FightStrip.zoneMons')"
            @click="zoneMonsModal.open()"
          >
            <BallIcon class="h-5 w-5" :class="{ 'opacity-50': !hasAllZoneMons }" />
            <span v-if="hasAllZoneMons" class="i-carbon-checkmark-filled absolute bottom-0 right-0 rounded-full bg-white text-[11px] text-green-600" aria-hidden="true" />
          </button>
        </template>
        <template #right>
          <span v-if="!atVillage" class="flex flex-none items-center gap-1 text-[12px] font-extrabold tabular-nums" :title="t('components.layout.FightStrip.wins', { n: wins.toLocaleString() })">
            <span class="i-carbon-trophy text-amber-500" aria-hidden="true" />
            {{ wins.toLocaleString() }}
          </span>
          <span v-else-if="objectives.length" class="flex flex-none items-center gap-1.5 text-[11px]">
            <span class="font-bold tabular-nums">{{ doneCount }}/{{ objectives.length }}</span>
            <span class="h-1 w-8 flex-none overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden="true">
              <span class="block h-full rounded-full bg-emerald-500" :style="{ width: `${villagePercent}%` }" />
            </span>
          </span>
        </template>
      </ZoneStepper>
    </template>
    <template v-else-if="isVillage">
      <div class="side min-w-0 flex items-center gap-1.5 text-[12px]">
        <span class="i-carbon:location-filled h-4 w-4 flex-none text-brand-ink" aria-hidden="true" />
        <span class="truncate text-gray-900 font-semibold dark:text-gray-100">{{ t(zoneStore.current.name) }}</span>
      </div>
      <UiButton
        v-if="showBack"
        variant="tonal"
        tone="brand"
        size="sm"
        native-type="button"
        class="back-to-scene"
        @click="layout.backToGame()"
      >
        <div :class="isVillage ? 'i-carbon:location-filled' : 'i-carbon:arrow-left'" aria-hidden="true" />
        {{ isVillage ? t('components.layout.FightStrip.backToVillage') : t('components.layout.FightStrip.backToFight') }}
      </UiButton>
      <span v-else aria-hidden="true" />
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

      <!-- Mobile: the central button of the app bar sits here, in front of the strip. -->
      <UiButton
        v-if="showBack"
        variant="tonal"
        tone="brand"
        size="sm"
        native-type="button"
        class="back-to-scene"
        @click="layout.backToGame()"
      >
        <div :class="isVillage ? 'i-carbon:location-filled' : 'i-carbon:arrow-left'" aria-hidden="true" />
        {{ isVillage ? t('components.layout.FightStrip.backToVillage') : t('components.layout.FightStrip.backToFight') }}
      </UiButton>
      <span v-else aria-hidden="true" />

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
    <span v-if="!isVillage && !isZone" class="sr-only" role="status" aria-live="polite">{{ announce }}</span>
  </div>
</template>

<style scoped>
.zone-dex::after {
  content: '';
  position: absolute;
  inset: -0.25rem;
}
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
@media (prefers-reduced-motion: reduce) {
  .is-danger::after {
    animation: none;
  }
}
</style>

<style>
html.reduce-motion .fight-strip.is-danger::after {
  animation: none;
}
</style>
