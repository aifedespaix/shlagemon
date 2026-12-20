<script setup lang="ts">
import type { CasinoRoom } from '~/utils/casino/rooms'
import { ROOM_MIN_CHIPS } from '~/utils/casino/rooms'

/**
 * Hall d'accueil du casino : une enseigne à ampoules, une bannière de reprise quand une
 * partie est en cours, puis les jeux d'adresse (tarot, poker), les jeux de hasard et les
 * services (guichet, boîtes). Une tuile trop chère est grisée avec le minimum requis.
 */
defineProps<{
  chips: number
  /** Parties à reprendre, dans l'ordre d'affichage. */
  live: { room: CasinoRoom, label: string }[]
}>()
const emit = defineEmits<{ (e: 'enter', room: CasinoRoom): void }>()
const { t } = useI18n()

const SKILL: { room: CasinoRoom, icon: string }[] = [
  { room: 'tarot', icon: 'i-mdi:cards-playing-spade-multiple' },
  { room: 'poker', icon: 'i-mdi:poker-chip' },
]
const LUCK: { room: CasinoRoom, icon: string }[] = [
  { room: 'roulette', icon: 'i-mdi:circle-slice-8' },
  { room: 'slots', icon: 'i-mdi:slot-machine' },
  { room: 'blackjack', icon: 'i-mdi:cards-playing-spade' },
]
const SERVICES: { room: CasinoRoom, icon: string }[] = [
  { room: 'counter', icon: 'i-mdi:swap-horizontal-bold' },
  { room: 'boxes', icon: 'i-mdi:gift' },
]
const BULBS = Array.from({ length: 14 }, (_, i) => i)
const short = (room: CasinoRoom, chips: number) => (ROOM_MIN_CHIPS[room] ?? 0) > chips
</script>

<template>
  <div class="hall mx-auto max-w-3xl w-full flex flex-col gap-2.5">
    <!-- Enseigne -->
    <div class="sign" aria-hidden="false">
      <div class="bulbs" aria-hidden="true">
        <span v-for="i in BULBS" :key="i" class="bulb" :style="{ '--i': i }" />
      </div>
      <h2 class="neon">
        {{ t('components.casino.Hall.sign') }}
      </h2>
      <p class="text-[11px] text-amber-200/90 tracking-widest uppercase">
        {{ t('components.casino.Hall.tagline') }}
      </p>
      <span class="spark s1" aria-hidden="true">✦</span>
      <span class="spark s2" aria-hidden="true">✧</span>
      <span class="spark s3" aria-hidden="true">✦</span>
    </div>

    <!-- Parties à reprendre -->
    <button
      v-for="l in live"
      :key="l.room"
      type="button"
      class="resume"
      @click="emit('enter', l.room)"
    >
      <span class="i-mdi:play-circle h-7 w-7 shrink-0" aria-hidden="true" />
      <span class="min-w-0 flex-1 text-left">
        <b class="block">{{ t('components.casino.Hall.resume') }}</b>
        <span class="block truncate text-xs">{{ l.label }}</span>
      </span>
    </button>

    <!-- Jeux d'adresse -->
    <section :aria-label="t('components.casino.Hall.skill')">
      <h3 class="section">
        {{ t('components.casino.Hall.skill') }}
      </h3>
      <div class="grid grid-cols-2 gap-2">
        <button
          v-for="g in SKILL"
          :key="g.room"
          type="button"
          class="tile big"
          :class="{ off: short(g.room, chips) }"
          @click="emit('enter', g.room)"
        >
          <span class="badge-new">{{ t('components.casino.Hall.new') }}</span>
          <span :class="g.icon" class="h-9 w-9 text-amber-300" aria-hidden="true" />
          <b class="text-base">{{ t(`components.casino.Hall.${g.room}.name`) }}</b>
          <span class="text-[11px] text-emerald-100 leading-tight">{{ t(`components.casino.Hall.${g.room}.line`) }}</span>
          <span class="text-[11px] text-amber-200 font-bold">
            {{ short(g.room, chips) ? t('components.casino.Hall.needs', { n: ROOM_MIN_CHIPS[g.room] }) : t(`components.casino.Hall.${g.room}.stakes`) }}
          </span>
        </button>
      </div>
    </section>

    <!-- Jeux de hasard -->
    <section :aria-label="t('components.casino.Hall.luck')">
      <h3 class="section">
        {{ t('components.casino.Hall.luck') }}
      </h3>
      <div class="grid grid-cols-3 gap-2">
        <button
          v-for="g in LUCK"
          :key="g.room"
          type="button"
          class="tile"
          :class="{ off: short(g.room, chips) }"
          @click="emit('enter', g.room)"
        >
          <span :class="g.icon" class="h-7 w-7 text-amber-300" aria-hidden="true" />
          <b class="text-sm">{{ t(`components.casino.Hall.${g.room}.name`) }}</b>
          <span class="text-[10px] text-amber-200 font-semibold">
            {{ short(g.room, chips) ? t('components.casino.Hall.needs', { n: ROOM_MIN_CHIPS[g.room] }) : t(`components.casino.Hall.${g.room}.stakes`) }}
          </span>
        </button>
      </div>
    </section>

    <!-- Services -->
    <section :aria-label="t('components.casino.Hall.services')">
      <h3 class="section">
        {{ t('components.casino.Hall.services') }}
      </h3>
      <div class="grid grid-cols-2 gap-2">
        <button v-for="g in SERVICES" :key="g.room" type="button" class="svc" @click="emit('enter', g.room)">
          <span :class="g.icon" class="h-6 w-6 shrink-0" aria-hidden="true" />
          <span class="min-w-0 text-left">
            <b class="block text-sm">{{ t(`components.casino.Hall.${g.room}.name`) }}</b>
            <span class="block text-[11px] leading-tight opacity-80">{{ t(`components.casino.Hall.${g.room}.line`) }}</span>
          </span>
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.sign {
  position: relative;
  overflow: hidden;
  border: 3px solid #d4a017;
  border-radius: 1rem;
  background: #07281c;
  padding: 1.1rem 0.5rem 0.6rem;
  text-align: center;
}
.neon {
  font-size: 1.55rem;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: #fff3c4;
  text-shadow:
    0 0 6px #ffd34d,
    0 0 14px #ff9d2e,
    0 0 28px #ff5a1f;
  text-transform: uppercase;
  line-height: 1.1;
}
.bulbs {
  position: absolute;
  inset: 0.25rem 0.6rem auto;
  display: flex;
  justify-content: space-between;
}
.bulb {
  height: 0.45rem;
  width: 0.45rem;
  border-radius: 9999px;
  background: #ffe27a;
  box-shadow: 0 0 6px 1px #ffd34d;
}
.spark {
  position: absolute;
  color: #ffe27a;
  font-size: 0.9rem;
}
.s1 {
  left: 8%;
  top: 38%;
}
.s2 {
  right: 10%;
  top: 30%;
  font-size: 1.1rem;
}
.s3 {
  right: 22%;
  bottom: 10%;
  font-size: 0.7rem;
}
@media (prefers-reduced-motion: no-preference) {
  .bulb {
    animation: chase 1.4s steps(2, jump-none) infinite;
    animation-delay: calc(var(--i) * 0.1s);
  }
  .neon {
    animation: flicker 5s linear infinite;
  }
  .spark {
    animation: twinkle 2.4s ease-in-out infinite;
  }
  .s2 {
    animation-delay: 0.8s;
  }
  .s3 {
    animation-delay: 1.5s;
  }
  .tile:not(.off):hover,
  .svc:hover {
    transform: translateY(-2px);
  }
  .badge-new {
    animation: pulse 1.8s ease-in-out infinite;
  }
}
@keyframes chase {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.25;
  }
}
@keyframes flicker {
  0%,
  92%,
  96%,
  100% {
    opacity: 1;
  }
  94% {
    opacity: 0.7;
  }
  98% {
    opacity: 0.85;
  }
}
@keyframes twinkle {
  0%,
  100% {
    opacity: 0.2;
    transform: scale(0.7);
  }
  50% {
    opacity: 1;
    transform: scale(1.2);
  }
}
@keyframes pulse {
  50% {
    transform: scale(1.08);
  }
}
.section {
  margin-bottom: 0.3rem;
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #8a6a00;
}
:global(.dark .section) {
  color: #e6c86a;
}
.resume {
  display: flex;
  min-height: 3.25rem;
  align-items: center;
  gap: 0.6rem;
  border: 2px solid #ffe27a;
  border-radius: 0.9rem;
  background: #d4a017;
  padding: 0.4rem 0.75rem;
  color: #2b2100;
}
.tile {
  position: relative;
  display: flex;
  min-height: 5.5rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.15rem;
  border: 2px solid #d4a017;
  border-radius: 0.9rem;
  background: #0f6b45;
  padding: 0.5rem 0.4rem;
  color: #fff;
  text-align: center;
  transition:
    transform 0.12s,
    box-shadow 0.12s;
}
.tile.big {
  min-height: 9rem;
}
.tile:hover:not(.off) {
  box-shadow: 0 0 14px 2px #ffd34d66;
}
.tile:focus-visible,
.svc:focus-visible,
.resume:focus-visible {
  outline: 3px solid #ffe27a;
  outline-offset: 2px;
}
.tile.off {
  opacity: 0.55;
  filter: saturate(0.6);
}
.badge-new {
  position: absolute;
  right: 0.4rem;
  top: 0.4rem;
  border-radius: 9999px;
  background: #ff3d6b;
  padding: 0 0.4rem;
  font-size: 0.6rem;
  font-weight: 800;
  text-transform: uppercase;
  color: #fff;
}
.svc {
  display: flex;
  min-height: 3.25rem;
  align-items: center;
  gap: 0.5rem;
  border: 1px solid #c9cdd2;
  border-radius: 0.9rem;
  background: #fff;
  padding: 0.4rem 0.6rem;
  color: #1b1f27;
  transition: transform 0.12s;
}
:global(.dark .svc) {
  background: #1f2937;
  border-color: #374151;
  color: #e5e7eb;
}
</style>
