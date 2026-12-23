<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import type { CouchChannel } from '~/utils/couch'
import { caillou } from '~/data/characters/caillou'
import { COUCH_SEATS, couchDurationMs, couchStart, nextChannel, pickChannel, xpRatio } from '~/utils/couch'

/**
 * Le salon de Caillou : une télé qui diffuse de la bouillie en boucle, un
 * canapé à quatre places. Un Shlagémon posé là perd un niveau par minute
 * jusqu'au niveau choisi. Le décor ne dit rien de l'effet : un halo de couleurs
 * qui change, un fond sonore de télé, des regards vides.
 */
const dex = useShlagedexStore()
const couch = useCouchStore()
const audio = useAudioStore()
const { t, tm } = useI18n()
const { formatDuration } = useFormatDuration()

const quip = ref('')
function say(kind: 'welcome' | 'sit' | 'leave' | 'full' | 'done') {
  const lines = tm(`components.couch.Room.quips.${kind}`)
  const n = Array.isArray(lines)
    ? lines.length
    : 1
  quip.value = t(`components.couch.Room.quips.${kind}.${Math.floor(Math.random() * n)}`)
}
say('welcome')

interface Seated { mon: DexShlagemon, target: number, ratio: number, remaining: string }

/** Les places, dans l'ordre d'arrivée, puis les places libres. */
const slots = computed<(Seated | null)[]>(() => {
  const seated: Seated[] = []
  for (const seat of couch.seats) {
    const mon = dex.shlagemons.find(m => m.id === seat.monId)
    if (!mon)
      continue
    seated.push({
      mon,
      target: seat.target,
      ratio: xpRatio(mon.lvl, mon.xp),
      remaining: formatDuration(Math.max(1, Math.ceil(couch.remainingMs(mon.id) / 1000))),
    })
  }
  return Array.from({ length: COUCH_SEATS }, (_, i) => seated[i] ?? null)
})
const taken = computed(() => slots.value.filter(Boolean) as Seated[])

// --- Choix du Shlagémon puis du niveau d'arrêt
const picking = ref(false)
const sitting = ref(false)
const chosen = ref<DexShlagemon | null>(null)
const target = ref(1)

const unavailableIds = computed(() => dex.shlagemons
  .filter(m => m.busy || m.resting || m.lvl <= 1)
  .map(m => m.id))
const anyAvailable = computed(() => unavailableIds.value.length < dex.shlagemons.length)

function openPicker() {
  if (!couch.freeSeats) {
    say('full')
    return
  }
  picking.value = true
}
function choose(mon: DexShlagemon) {
  chosen.value = mon
  target.value = Math.max(1, mon.lvl - 10)
  nextTick(() => {
    sitting.value = true
  })
}
const maxTarget = computed(() => Math.max(1, (chosen.value?.lvl ?? 2) - 1))
function setTarget(value: number) {
  target.value = Math.min(maxTarget.value, Math.max(1, Math.round(value)))
}
const summary = computed(() => {
  const mon = chosen.value
  if (!mon)
    return ''
  const ms = couchDurationMs(couchStart(mon.lvl, mon.xp), target.value)
  return t('components.couch.Room.summary', {
    from: mon.lvl,
    to: target.value,
    time: formatDuration(Math.max(1, Math.round(ms / 1000))),
  })
})
const isMain = computed(() => !!chosen.value && dex.activeShlagemon?.id === chosen.value.id)

function confirmSit() {
  const mon = chosen.value
  if (!mon)
    return
  if (couch.sit(mon.id, target.value))
    say('sit')
  sitting.value = false
  chosen.value = null
}
function getUp(mon: DexShlagemon) {
  if (couch.leave(mon.id))
    say('leave')
}

// Quand quelqu'un se lève de lui-même, Caillou le remarque.
watch(() => couch.seats.length, (n, o) => {
  if (n < o)
    say('done')
})

// --- Chaînes : une différente à chaque visite, et on peut zapper en touchant la télé.
const channel = ref<CouchChannel>(pickChannel())
const zapping = ref(false)
const zaps = ref(0)

// --- Ambiance : la musique se tait, la télé prend le relais.
let soundId: number | undefined
let current: CouchChannel | null = null
function startSound() {
  current = channel.value
  soundId = audio.playSfx(`couch-tv-${channel.value}`, { loop: true })
}
function stopSound() {
  if (current)
    audio.stopSfx(`couch-tv-${current}`, soundId)
  current = null
}
function zap() {
  stopSound()
  channel.value = nextChannel(channel.value)
  zapping.value = true
  zaps.value++
  audio.playSynthSfx('click', 'tv')
  setTimeout(() => {
    zapping.value = false
  }, 260)
  startSound()
}
onMounted(() => {
  audio.pauseMusic()
  startSound()
})
onBeforeUnmount(() => {
  stopSound()
  audio.resumeMusic()
})
</script>

<template>
  <div class="couch min-h-0 w-full flex flex-1 flex-col gap-3 overflow-y-auto p-1" md="p-2">
    <section class="room" :class="[{ lit: taken.length }, `ch-${channel}`]" :aria-label="t('components.couch.Room.sceneLabel')">
      <i class="halo" aria-hidden="true" />
      <div class="host">
        <div class="avatar">
          <CharacterImage :id="caillou.id" :alt="caillou.name" class="object-cover object-top" />
        </div>
        <p class="bubble" role="status" aria-live="polite">
          <span class="who">Caillou</span>
          {{ quip }}
        </p>
      </div>

      <div
        class="tv"
        :class="[`ch-${channel}`, { zapping }]"
        role="button"
        tabindex="0"
        :aria-label="t('components.couch.Room.zap', { channel: t(`components.couch.Room.channels.${channel}`) })"
        @click="zap"
        @keydown.enter.prevent="zap"
        @keydown.space.prevent="zap"
      >
        <div class="screen">
          <i class="pic" />
          <i class="blob" />
          <i class="subs"><b /><b /></i>
          <i class="scan" />
          <i class="glare" />
          <span class="live"><u />{{ t(`components.couch.Room.channels.${channel}`) }}</span>
        </div>
        <i class="stand" />
      </div>
      <i class="beam" aria-hidden="true" />

      <div class="sofa">
        <i class="back" />
        <i class="arm arm-l" />
        <i class="arm arm-r" />
        <ul class="seats">
          <li v-for="(slot, i) in slots" :key="slot?.mon.id ?? `free-${i}`" class="seat" :class="{ free: !slot }">
            <div v-if="slot" class="sitter">
              <div class="sprite">
                <ShlagemonImage :id="slot.mon.base.id" :alt="t(slot.mon.base.name)" :shiny="slot.mon.isShiny" :ultra="slot.mon.isUltra" class="object-contain" />
              </div>
              <i class="tint" aria-hidden="true" />
              <span class="badge">{{ slot.mon.lvl }}</span>
            </div>
            <button
              v-else
              type="button"
              class="plus"
              :disabled="!anyAvailable"
              :aria-label="t('components.couch.Room.addAria', { n: i + 1 })"
              @click="openPicker"
            >
              +
            </button>
            <i class="cushion" />
          </li>
        </ul>
      </div>
    </section>

    <CouchTvNews :index="zaps" />

    <UiButton size="lg" block :disabled="!couch.freeSeats || !anyAvailable" @click="openPicker">
      {{ couch.freeSeats ? t('components.couch.Room.pickBtn') : t('components.couch.Room.full') }}
    </UiButton>

    <ul v-if="taken.length" class="rows">
      <li v-for="s in taken" :key="s.mon.id" class="row">
        <div class="thumb">
          <ShlagemonImage :id="s.mon.base.id" :alt="t(s.mon.base.name)" :shiny="s.mon.isShiny" :ultra="s.mon.isUltra" class="object-contain" />
        </div>
        <div class="info">
          <div class="line">
            <b class="truncate">{{ t(s.mon.base.name) }}</b>
            <span class="lvl">{{ t('components.couch.Room.level', { lvl: s.mon.lvl }) }}</span>
          </div>
          <div class="xp" role="progressbar" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(s.ratio * 100)">
            <i :key="s.mon.lvl" :style="{ width: `${s.ratio * 100}%` }" />
          </div>
          <small>{{ t('components.couch.Room.until', { lvl: s.target }) }} · {{ t('components.couch.Room.left', { time: s.remaining }) }}</small>
        </div>
        <UiButton size="sm" variant="tonal" tone="neutral" class="up" @click="getUp(s.mon)">
          {{ t('components.couch.Room.getUp') }}
        </UiButton>
      </li>
    </ul>
    <div v-else class="empty">
      <b>{{ t('components.couch.Room.emptyTitle') }}</b>
      {{ t('components.couch.Room.emptyText') }}
    </div>

    <ShlagemonSelectModal
      v-model="picking"
      :title="t('components.couch.Room.pickTitle')"
      :disabled-ids="unavailableIds"
      @select="choose"
    />

    <UiModal v-model="sitting" :title="t('components.couch.Room.sitTitle')" size="sm">
      <div v-if="chosen" class="flex flex-col gap-4">
        <div class="flex items-center gap-3">
          <div class="size-14 flex-none">
            <ShlagemonImage :id="chosen.base.id" :alt="t(chosen.base.name)" :shiny="chosen.isShiny" :ultra="chosen.isUltra" class="object-contain" />
          </div>
          <div class="min-w-0">
            <b class="block truncate">{{ t(chosen.base.name) }}</b>
            <span class="text-sm opacity-70">{{ t('components.couch.Room.level', { lvl: chosen.lvl }) }}</span>
          </div>
        </div>

        <div class="flex flex-col items-center gap-2">
          <span class="text-sm opacity-70">{{ t('components.couch.Room.stayUntil') }}</span>
          <div class="flex items-center gap-2">
            <UiButton size="sm" variant="tonal" tone="neutral" :disabled="target <= 1" :aria-label="t('components.couch.Room.minus', { n: 10 })" @click="setTarget(target - 10)">
              −10
            </UiButton>
            <UiButton size="sm" variant="tonal" tone="neutral" :disabled="target <= 1" :aria-label="t('components.couch.Room.minus', { n: 1 })" @click="setTarget(target - 1)">
              −1
            </UiButton>
            <b class="min-w-14 text-center text-3xl tabular-nums">{{ target }}</b>
            <UiButton size="sm" variant="tonal" tone="neutral" :disabled="target >= maxTarget" :aria-label="t('components.couch.Room.plus', { n: 1 })" @click="setTarget(target + 1)">
              +1
            </UiButton>
            <UiButton size="sm" variant="tonal" tone="neutral" :disabled="target >= maxTarget" :aria-label="t('components.couch.Room.plus', { n: 10 })" @click="setTarget(target + 10)">
              +10
            </UiButton>
          </div>
          <input
            :value="target"
            type="range"
            min="1"
            :max="maxTarget"
            class="w-full"
            :aria-label="t('components.couch.Room.stayUntil')"
            @input="setTarget(Number(($event.target as HTMLInputElement).value))"
          >
          <button type="button" class="low" :disabled="target <= 1" @click="setTarget(1)">
            {{ t('components.couch.Room.lowest') }}
          </button>
          <p class="m-0 text-sm font-semibold">
            {{ summary }}
          </p>
          <p v-if="isMain" class="m-0 text-center text-xs opacity-70">
            {{ t('components.couch.Room.mainNote') }}
          </p>
        </div>
      </div>
      <template #footer>
        <div class="flex gap-2">
          <UiButton class="flex-1" variant="tonal" tone="neutral" @click="sitting = false">
            {{ t('components.couch.Room.cancel') }}
          </UiButton>
          <UiButton class="flex-1" @click="confirmSit">
            {{ t('components.couch.Room.sit') }}
          </UiButton>
        </div>
      </template>
    </UiModal>
  </div>
</template>

<style scoped>
.couch {
  container-type: inline-size;
}
.couch > * {
  flex-shrink: 0;
}
.room {
  --wall: #1a1523;
  --floor: #120e19;
  --cream: #f2e3bd;
  --tx: #ece8f6;
  position: relative;
  isolation: isolate;
  overflow: hidden;
  border-radius: 0.875rem;
  background: linear-gradient(var(--wall) 0 72%, var(--floor) 72%);
  color: var(--tx);
  padding-bottom: 0.75rem;
}
/* --- Halo : la lumière de la télé, qui change de couleur tout le temps --- */
.halo {
  position: absolute;
  inset: -10% -10% 0;
  z-index: -1;
  pointer-events: none;
  background: var(
    --halo,
    radial-gradient(55% 50% at 50% 30%, rgb(70 200 255 / 0.55), transparent 70%),
    radial-gradient(40% 40% at 28% 38%, rgb(255 70 190 / 0.4), transparent 70%),
    radial-gradient(40% 40% at 74% 36%, rgb(255 210 70 / 0.32), transparent 70%)
  );
  mix-blend-mode: screen;
  opacity: 0.55;
  animation:
    hue var(--hue-dur, 18s) linear infinite,
    flicker 5.3s steps(1, end) infinite;
  transition: opacity 1s;
}
.room.lit .halo {
  opacity: 0.85;
}
@keyframes hue {
  to {
    filter: hue-rotate(360deg);
  }
}
@keyframes flicker {
  0%,
  100% {
    opacity: 0.6;
  }
  8% {
    opacity: 0.45;
  }
  10% {
    opacity: 0.7;
  }
  37% {
    opacity: 0.55;
  }
  39% {
    opacity: 0.75;
  }
  63% {
    opacity: 0.5;
  }
  66% {
    opacity: 0.68;
  }
  86% {
    opacity: 0.58;
  }
}
.host {
  display: flex;
  align-items: flex-end;
  gap: 0.6rem;
  padding: 0.75rem;
}
.avatar {
  width: 3.25rem;
  height: 3.25rem;
  flex: none;
  overflow: hidden;
  border-radius: 50%;
  border: 2px solid rgb(255 255 255 / 0.3);
  background: var(--wall);
}
.bubble {
  flex: 1;
  margin: 0;
  background: rgb(255 255 255 / 0.1);
  border: 1px solid rgb(255 255 255 / 0.14);
  border-radius: 14px 14px 14px 4px;
  padding: 0.5rem 0.75rem;
  font-size: 0.85rem;
}
.who {
  display: block;
  font-size: 0.75rem;
  font-weight: 700;
  opacity: 0.7;
}
/* --- La télé --- */
.tv {
  position: relative;
  z-index: 2;
  width: clamp(11rem, 46cqw, 19rem);
  margin: 0.25rem auto 0;
}
.screen {
  position: relative;
  aspect-ratio: 16 / 10;
  overflow: hidden;
  border: 0.55rem solid #0a0a0e;
  border-radius: 0.7rem;
  background: #0a0a0e;
  box-shadow:
    0 0 2.5rem 0.4rem rgb(120 200 255 / 0.35),
    0 0 0 2px #24222c;
  animation: glow var(--hue-dur, 18s) linear infinite;
}
@keyframes glow {
  to {
    filter: hue-rotate(360deg);
  }
}
.screen > i,
.screen > span {
  position: absolute;
}
.pic {
  inset: 0;
  background: linear-gradient(115deg, #ff4d6d, #ffd166 25%, #06d6a0 50%, #118ab2 75%, #c77dff);
  background-size: 300% 100%;
  animation:
    pan 9s linear infinite,
    cut 12s steps(1, end) infinite;
}
@keyframes pan {
  to {
    background-position: -300% 0;
  }
}
@keyframes cut {
  0% {
    filter: hue-rotate(0deg) saturate(1.1);
  }
  17% {
    filter: hue-rotate(80deg) saturate(1.3);
  }
  33% {
    filter: hue-rotate(200deg) saturate(0.9);
  }
  58% {
    filter: hue-rotate(290deg) saturate(1.4);
  }
  80% {
    filter: hue-rotate(140deg) saturate(1);
  }
}
.blob {
  left: 0;
  top: 18%;
  width: 22%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: rgb(255 255 255 / 0.55);
  animation: bounce 4.2s ease-in-out infinite alternate;
}
@keyframes bounce {
  0% {
    transform: translate(40%, 0);
  }
  50% {
    transform: translate(190%, 90%);
  }
  100% {
    transform: translate(340%, 10%);
  }
}
.subs {
  left: 8%;
  right: 8%;
  bottom: 9%;
  display: grid;
  gap: 4px;
  justify-items: center;
}
.subs b {
  display: block;
  height: 5px;
  border-radius: 3px;
  background: rgb(255 255 255 / 0.9);
  animation: talk 1.7s steps(1, end) infinite;
}
.subs b:nth-child(1) {
  width: 70%;
}
.subs b:nth-child(2) {
  width: 42%;
  animation-delay: -0.6s;
}
@keyframes talk {
  0% {
    transform: scaleX(1);
  }
  22% {
    transform: scaleX(0.6);
  }
  41% {
    transform: scaleX(0.9);
  }
  67% {
    transform: scaleX(0.35);
  }
  83% {
    transform: scaleX(0.8);
  }
}
.scan {
  inset: 0;
  background: repeating-linear-gradient(0deg, rgb(0 0 0 / 0.22) 0 1px, transparent 1px 3px);
}
.glare {
  inset: 0;
  background: linear-gradient(120deg, rgb(255 255 255 / 0.18), transparent 35%);
}
.live {
  left: 6px;
  top: 5px;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.6rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #fff;
  text-shadow: 0 1px 2px rgb(0 0 0 / 0.6);
}
.live u {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #ff3b3b;
  animation: blink 1.4s steps(1, end) infinite;
}
@keyframes blink {
  50% {
    opacity: 0.15;
  }
}
.stand {
  display: block;
  width: 34%;
  height: 0.55rem;
  margin: 0 auto;
  background: #0a0a0e;
  clip-path: polygon(12% 0, 88% 0, 100% 100%, 0 100%);
}
/* Cône de lumière de la télé vers le canapé */
.beam {
  position: absolute;
  left: 50%;
  top: 11rem;
  z-index: 1;
  width: min(92%, 40rem);
  height: 11rem;
  transform: translateX(-50%);
  clip-path: polygon(34% 0, 66% 0, 100% 100%, 0 100%);
  background: linear-gradient(rgb(150 220 255 / 0.5), transparent);
  mix-blend-mode: screen;
  opacity: 0.2;
  pointer-events: none;
  animation:
    hue var(--hue-dur, 18s) linear infinite,
    flicker 5.3s steps(1, end) infinite;
}
/* --- Le canapé --- */
.sofa {
  position: relative;
  z-index: 3;
  width: 94%;
  margin: 1.25rem auto 0;
}
.back {
  position: absolute;
  inset: 0 0.9rem auto;
  height: 6.4rem;
  border-radius: 1.1rem 1.1rem 0.3rem 0.3rem;
  background: #4b2142;
  box-shadow: inset 0 -0.6rem 0 rgb(0 0 0 / 0.16);
}
.arm {
  position: absolute;
  bottom: 0;
  width: 1.5rem;
  height: 7.4rem;
  border-radius: 0.9rem 0.9rem 0.4rem 0.4rem;
  background: #63305a;
}
.arm-l {
  left: 0;
}
.arm-r {
  right: 0;
}
.seats {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.3rem;
  margin: 0;
  padding: 0 1.7rem;
  list-style: none;
}
.seat {
  position: relative;
  height: 8.3rem;
  min-width: 0;
}
.cushion {
  position: absolute;
  inset: auto 0 0;
  height: 2.9rem;
  border-radius: 0.8rem;
  background: #7c3a66;
  border-top: 3px solid #a2557f;
}
.seat.free .cushion {
  opacity: 0.55;
}
.sitter {
  position: absolute;
  inset: 0 0.2rem 1.9rem;
  z-index: 1;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.sprite {
  width: 92%;
  max-width: 6.5rem;
  animation: sway 6s ease-in-out infinite alternate;
  transform-origin: 50% 100%;
}
.seat:nth-child(2) .sprite {
  animation-delay: -1.5s;
}
.seat:nth-child(3) .sprite {
  animation-delay: -3s;
}
.seat:nth-child(4) .sprite {
  animation-delay: -4.5s;
}
@keyframes sway {
  from {
    transform: rotate(-2.5deg) translateY(0);
  }
  to {
    transform: rotate(2.5deg) translateY(2px);
  }
}
/* La lumière de la télé sur le visage : même teinte qui tourne, par-dessus */
.tint {
  position: absolute;
  inset: 0 0 -1.9rem;
  background: radial-gradient(60% 55% at 50% 40%, rgb(140 220 255 / 0.7), transparent 75%);
  mix-blend-mode: screen;
  pointer-events: none;
  opacity: 0.5;
  animation:
    hue var(--hue-dur, 18s) linear infinite,
    flicker 5.3s steps(1, end) infinite;
}
.badge {
  position: absolute;
  right: 0;
  bottom: 0.5rem;
  z-index: 2;
  min-width: 1.6rem;
  padding: 0 0.35rem;
  border-radius: 0.5rem;
  background: rgb(10 8 16 / 0.8);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 800;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.plus {
  position: absolute;
  left: 50%;
  top: 38%;
  z-index: 2;
  transform: translate(-50%, -50%);
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 50%;
  border: 2px dashed rgb(255 255 255 / 0.55);
  background: rgb(255 255 255 / 0.08);
  color: #fff;
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
}
.plus:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

/* --- Chaînes --- */
.tv {
  cursor: pointer;
}
.tv.zapping .screen::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 3;
  background: repeating-linear-gradient(0deg, rgb(255 255 255 / 0.6) 0 2px, rgb(0 0 0 / 0.7) 2px 4px), #888;
  animation: snow 0.12s steps(2, end) infinite;
}
@keyframes snow {
  50% {
    transform: translate(3px, -2px);
  }
}
/* Canal 13½ : acide, ça tourne dans tous les sens */
.room.ch-weird {
  --halo:
    radial-gradient(55% 50% at 50% 30%, rgb(120 255 60 / 0.5), transparent 70%),
    radial-gradient(40% 40% at 28% 38%, rgb(150 40 255 / 0.5), transparent 70%),
    radial-gradient(40% 40% at 74% 36%, rgb(255 40 160 / 0.4), transparent 70%);
  --hue-dur: 7s;
}
.ch-weird .pic {
  inset: -60%;
  background: conic-gradient(#7bff3a, #6a00ff, #ff00aa, #00e5ff, #7bff3a);
  background-size: 100% 100%;
  animation:
    spin 9s linear infinite,
    cut 5s steps(1, end) infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
.ch-weird .blob {
  border-radius: 20% 80% 30% 70%;
  background: rgb(0 0 0 / 0.55);
  animation: bounce 1.9s ease-in-out infinite alternate;
}
/* Télé-Achat Max : rayures rouges et jaunes, prix qui bondit */
.room.ch-shop {
  --halo:
    radial-gradient(55% 50% at 50% 30%, rgb(255 60 70 / 0.5), transparent 70%),
    radial-gradient(40% 40% at 28% 38%, rgb(255 220 60 / 0.45), transparent 70%),
    radial-gradient(40% 40% at 74% 36%, rgb(255 120 40 / 0.4), transparent 70%);
  --hue-dur: 30s;
}
.ch-shop .pic {
  background: repeating-linear-gradient(135deg, #e11d48 0 14px, #fde047 14px 28px);
  background-size: 40px 40px;
  animation: stripes 0.9s linear infinite;
}
@keyframes stripes {
  to {
    background-position: 40px 0;
  }
}
.ch-shop .blob {
  width: 36%;
  aspect-ratio: 2.4;
  border-radius: 6px;
  background: #fff;
  border: 3px solid #e11d48;
  animation: bounce 1.3s ease-in-out infinite alternate;
}
/* Les Déchirés : bleu délavé, tout lentement */
.room.ch-drama {
  --halo:
    radial-gradient(55% 50% at 50% 30%, rgb(110 150 230 / 0.5), transparent 70%),
    radial-gradient(40% 40% at 28% 38%, rgb(160 130 200 / 0.3), transparent 70%),
    radial-gradient(40% 40% at 74% 36%, rgb(220 190 150 / 0.22), transparent 70%);
  --hue-dur: 60s;
}
.ch-drama .pic {
  background: linear-gradient(160deg, #1d3557, #457b9d 55%, #a8a29e);
  background-size: 200% 200%;
  animation: drift 14s ease-in-out infinite alternate;
  filter: saturate(0.7);
}
@keyframes drift {
  to {
    background-position: 100% 100%;
  }
}
.ch-drama .blob {
  opacity: 0.22;
  animation-duration: 16s;
}
/* --- Liste des places occupées --- */
.rows {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
@container (min-width: 640px) {
  .rows {
    grid-template-columns: 1fr 1fr;
  }
}
.row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  border: 1px solid rgb(148 163 184 / 0.4);
  border-radius: 0.75rem;
  padding: 0.55rem 0.65rem;
  min-width: 0;
}
.thumb {
  width: 2.75rem;
  height: 2.75rem;
  flex: none;
}
.info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}
.lvl {
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.info small {
  font-size: 0.75rem;
  opacity: 0.7;
}
.xp {
  height: 0.5rem;
  border-radius: 0.25rem;
  background: rgb(148 163 184 / 0.3);
  overflow: hidden;
}
.xp i {
  display: block;
  height: 100%;
  background: var(--brand-solid);
  transition: width 1s linear;
}
.up {
  flex: none;
}
.empty {
  border: 1.5px dashed rgb(148 163 184 / 0.5);
  border-radius: 0.75rem;
  padding: 1.25rem 1rem;
  text-align: center;
  font-size: 0.875rem;
  opacity: 0.85;
}
.empty b {
  display: block;
  font-size: 0.95rem;
}
.low {
  border: 0;
  background: none;
  color: inherit;
  text-decoration: underline;
  font-size: 0.8rem;
  opacity: 0.75;
  min-height: 2.25rem;
  cursor: pointer;
}
.low:disabled {
  opacity: 0.3;
  cursor: default;
}
@container (max-width: 520px) {
  .tv {
    width: 62cqw;
  }
  .beam {
    top: 9.5rem;
  }
  .arm {
    width: 1.1rem;
  }
  .seats {
    padding: 0 1.3rem;
    gap: 0.2rem;
  }
  .back {
    inset: 0 0.6rem auto;
  }
}
html.reduce-motion .halo,
html.reduce-motion .beam,
html.reduce-motion .tint,
html.reduce-motion .screen,
html.reduce-motion .pic,
html.reduce-motion .blob,
html.reduce-motion .subs b,
html.reduce-motion .live u,
html.reduce-motion .sprite {
  animation: none;
}
html.reduce-motion .xp i {
  transition: none;
}
</style>
