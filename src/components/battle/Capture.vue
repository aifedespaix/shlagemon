<script setup lang="ts">
import type { DexShlagemon } from '~/type'
import { ballHues } from '~/utils/ball'
import { rollCapture } from '~/utils/capture'

/**
 * Bouton de capture (bas droite de la scène) et séquence de lancer.
 *
 * Le résultat est tiré une seule fois au lancer avec la chance totale affichée ;
 * les secousses de la balle ne sont qu'un effet visuel. L'animation se joue
 * localement sur la zone de l'ennemi (pas de voile plein écran).
 */
const props = defineProps<{
  enemy: DexShlagemon | null
  enemyHp: number
  playerHp: number
  stopBattle: () => void
  /** Zone de l'ennemi dans laquelle l'animation est téléportée. */
  overlayTarget?: HTMLElement | null
}>()
const emit = defineEmits<{
  (e: 'finished', success: boolean): void
  /** Vrai pendant toute la séquence : l'ennemi réel est masqué derrière la balle. */
  (e: 'update:capturing', value: boolean): void
}>()

type Phase = 'idle' | 'shrink' | 'shake' | 'escape' | 'caught'

const SHRINK_MS = 300
const SHAKE_MS = 360
const END_MS = 500

const inventory = useInventoryStore()
const ballStore = useBallStore()
const captureLimitModal = useCaptureLimitModalStore()
const audio = useAudioStore()
const dex = useShlagedexStore()
const { t } = useI18n()

const enemyRef = toRef(props, 'enemy')
const enemyHpRef = toRef(props, 'enemyHp')
const { ball, ballCount, chance, needsBadge, interest, saturation, inviting } = useCaptureStatus(enemyRef, enemyHpRef)

const phase = ref<Phase>('idle')
const shake = ref(0)
const capturedEnemy = ref<DexShlagemon | null>(null)
const usedBall = ref(ball.value)
const cooldown = ref(false)
const timers: ReturnType<typeof setTimeout>[] = []

const busy = computed(() => phase.value !== 'idle')
const ballDisabled = computed(() =>
  busy.value || cooldown.value || ballCount.value <= 0 || props.enemyHp <= 0 || props.playerHp <= 0,
)
/** Verrou de badge : le bouton reste cliquable pour expliquer pourquoi. */
const badgeLocked = computed(() => needsBadge.value && ballCount.value > 0 && !ballDisabled.value)

const hue = computed(() => ballStore.current ? ballHues[ballStore.current] : '0deg')
const ballFilter = computed(() => {
  const sat = ballDisabled.value || badgeLocked.value
    ? 0
    : saturation.value
  return `hue-rotate(${hue.value}) saturate(${sat})`
})

const label = computed(() => {
  if (ballCount.value <= 0)
    return t('components.battle.Capture.label.noBall')
  if (needsBadge.value)
    return t('components.battle.Capture.label.badge')
  if (inviting.value)
    return t('components.battle.Capture.label.go')
  if (interest.value)
    return t('components.battle.Capture.label.weaken')
  return t('components.battle.Capture.label.throw')
})

const reason = computed(() => {
  if (!interest.value || needsBadge.value || ballCount.value <= 0)
    return null
  return {
    shiny: {
      text: t('components.battle.Capture.reason.shiny'),
      cls: 'reason-shiny',
    },
    new: {
      text: t('components.battle.Capture.reason.new'),
      cls: 'reason-new',
    },
    rarity: {
      text: t('components.battle.Capture.reason.rarity'),
      cls: 'reason-rarity',
    },
  }[interest.value]
})

const tooltip = computed(() => {
  if (cooldown.value)
    return t('components.battle.Capture.cooldown')
  if (ballCount.value <= 0)
    return t('components.battle.Capture.noBall')
  if (props.playerHp <= 0)
    return t('components.battle.Capture.playerKo')
  if (props.enemyHp <= 0)
    return t('components.battle.Capture.ko')
  if (needsBadge.value)
    return t('components.battle.Capture.needBadge')
  return t('components.battle.Capture.capture', {
    chance: Math.round(chance.value),
  })
})

function later(fn: () => void, ms: number) {
  timers.push(setTimeout(fn, ms))
}

function clearTimers() {
  timers.splice(0).forEach(clearTimeout)
}

function open() {
  // Ignore les clics répétés tant qu'une capture est en cours (évite de consommer plusieurs balls).
  if (busy.value)
    return
  const id = ballStore.current
  if (!id || !props.enemy || !ball.value || ballCount.value <= 0 || props.enemyHp <= 0 || props.playerHp <= 0)
    return
  if (needsBadge.value) {
    captureLimitModal.open(props.enemy.lvl)
    return
  }
  capturedEnemy.value = props.enemy
  usedBall.value = ball.value
  const success = rollCapture(props.enemy, ball.value)
  // Une capture réussie fait toujours trois secousses ; un échec s'arrête à la première ou à la deuxième.
  const shakes = success
    ? 3
    : 1 + Math.floor(Math.random() * 2)
  inventory.remove(id)
  props.stopBattle()
  emit('update:capturing', true)
  audio.playSfx('capture-start')
  shake.value = 0
  phase.value = 'shrink'
  for (let i = 1; i <= shakes; i++) {
    later(() => {
      phase.value = 'shake'
      shake.value = i
    }, SHRINK_MS + (i - 1) * SHAKE_MS)
  }
  later(() => {
    phase.value = success ? 'caught' : 'escape'
    audio.playSfx(success ? 'capture-success' : 'capture-fail')
  }, SHRINK_MS + shakes * SHAKE_MS)
  later(() => finish(success), SHRINK_MS + shakes * SHAKE_MS + END_MS)
}

function finish(success: boolean) {
  if (success && capturedEnemy.value)
    dex.captureEnemy(capturedEnemy.value)
  capturedEnemy.value = null
  phase.value = 'idle'
  emit('update:capturing', false)
  emit('finished', success)
  if (success) {
    cooldown.value = true
    later(() => (cooldown.value = false), 1000)
  }
}

onBeforeUnmount(() => {
  clearTimers()
  if (busy.value)
    emit('update:capturing', false)
})

defineExpose({ open })
</script>

<template>
  <div class="capture-fab pointer-events-none absolute z-30 flex flex-col items-center gap-1">
    <span v-if="reason && !busy" class="reason" :class="reason.cls">{{ reason.text }}</span>
    <button
      v-tooltip="tooltip"
      type="button"
      class="fab pointer-events-auto"
      :class="{ inviting: inviting && !ballDisabled, locked: badgeLocked, off: ballDisabled }"
      :aria-label="tooltip"
      :disabled="ballDisabled && !badgeLocked"
      :aria-disabled="ballDisabled"
      @click="open"
    >
      <span v-if="inviting && !ballDisabled" class="ping" aria-hidden="true" />
      <img
        src="/items/shlageball/shlageball.webp"
        alt=""
        class="ball-img"
        :style="{ filter: ballFilter }"
        draggable="false"
      >
      <span class="count" :class="ballCount > 0 ? 'bg-brand text-brand-on' : 'bg-red-600 text-white'" aria-hidden="true">{{ ballCount.toLocaleString() }}</span>
      <span v-if="badgeLocked" class="lock i-carbon-locked" aria-hidden="true" />
    </button>
    <span class="label" :class="{ go: inviting }" aria-hidden="true">{{ label }}</span>
  </div>

  <Teleport :to="overlayTarget ?? 'body'" :disabled="!overlayTarget">
    <div v-if="busy && enemy" class="capture-overlay" aria-live="polite">
      <div class="stage">
        <ShlagemonImage
          v-if="phase === 'shrink'"
          :id="enemy.base.id"
          :alt="t(enemy.base.name)"
          :shiny="enemy.isShiny"
          class="to-ball"
          no-animation
        />
        <img
          v-else
          :key="shake + phase"
          :src="usedBall?.image"
          alt=""
          class="ball"
          :class="[phase === 'shake' ? 'ball-shake' : '', phase === 'escape' ? 'ball-open' : '', phase === 'caught' ? 'ball-caught' : '']"
          :style="{ filter: `hue-rotate(${usedBall?.id ? ballHues[usedBall.id] : '0deg'})` }"
        >
        <span v-if="phase === 'escape'" class="result result-fail">{{ t('components.battle.Capture.escaped') }}</span>
        <span v-if="phase === 'caught'" class="result result-ok">{{ t('components.battle.Capture.caught') }}</span>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
/*
 * Directement sous la carte de l'ennemi (moitié haute, hors du sprite),
 * alignée sur elle : la ball reste liée aux données de la cible.
 */
.capture-fab {
  top: 176px;
  left: 8px;
  width: 180px;
  align-items: flex-start;
  padding-left: 6px;
}
@container scene (max-width: 380px) {
  .capture-fab {
    top: 170px;
  }
}
@container scene (min-width: 700px) {
  .capture-fab {
    top: 150px;
    left: 16px;
    width: 290px;
  }
}
.fab {
  position: relative;
  display: grid;
  place-items: center;
  width: 66px;
  height: 66px;
  border-radius: 50%;
  background: var(--sc-glass-strong);
  box-shadow: var(--sc-shadow);
  backdrop-filter: blur(6px);
  transition:
    transform 0.15s ease,
    opacity 0.2s ease;
}
.fab:hover:not(.off) {
  transform: scale(1.06);
}
.fab:active:not(.off) {
  transform: scale(0.96);
}
.fab:focus-visible {
  outline: 3px solid rgb(var(--brand-solid));
  outline-offset: 2px;
}
.fab.off {
  opacity: 0.6;
}
.fab.locked {
  box-shadow:
    var(--sc-shadow),
    inset 0 0 0 2px var(--sc-danger);
}
@media (min-width: 768px) {
  .fab {
    width: 74px;
    height: 74px;
  }
}
.ball-img {
  width: 60%;
  height: 60%;
  object-fit: contain;
  transition: filter 0.4s ease;
}
.inviting .ball-img {
  animation: rock 1.6s ease-in-out infinite;
  transform-origin: 50% 90%;
}
.ping {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 3px solid rgb(var(--brand-solid));
  animation: ping 1.6s ease-out infinite;
}
.count {
  position: absolute;
  right: -2px;
  bottom: -2px;
  min-width: 20px;
  border-radius: 999px;
  padding: 0 4px;
  font-size: 10px;
  font-weight: 800;
  line-height: 16px;
  text-align: center;
}
.lock {
  position: absolute;
  left: -2px;
  bottom: -2px;
  width: 16px;
  height: 16px;
  padding: 2px;
  border-radius: 50%;
  background: var(--sc-danger);
  color: #fff;
}
.label {
  border-radius: 999px;
  background: var(--sc-glass-strong);
  padding: 0 7px;
  color: var(--sc-fg);
  font-size: 10px;
  font-weight: 800;
  line-height: 16px;
  white-space: nowrap;
}
.label.go {
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
}
.reason {
  border-radius: 999px;
  padding: 0 7px;
  color: #fff;
  font-size: 10px;
  font-weight: 800;
  line-height: 16px;
  white-space: nowrap;
}
.reason-shiny {
  background: var(--sc-reason-shiny);
}
.reason-new {
  background: var(--sc-reason-new);
}
.reason-rarity {
  background: var(--sc-reason-rarity);
}

.capture-overlay {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: auto;
}
.stage {
  position: relative;
  display: grid;
  place-items: center;
  width: min(60%, 120px);
  aspect-ratio: 1;
}
.stage > * {
  grid-area: 1 / 1;
}
.ball {
  width: 70%;
}
.to-ball {
  width: 100%;
  height: 100%;
  object-fit: contain;
  animation: to-ball 0.3s ease-in forwards;
}
.ball-shake {
  animation: ball-shake 0.36s ease-in-out;
}
.ball-open {
  animation: ball-open 0.5s ease-out forwards;
}
.ball-caught {
  animation: ball-caught 0.5s ease-out forwards;
}
.result {
  align-self: end;
  margin-bottom: -22px;
  border-radius: 999px;
  padding: 1px 10px;
  color: #fff;
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
}
.result-fail {
  background: var(--sc-fail);
}
.result-ok {
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
}

@keyframes rock {
  0%,
  60%,
  100% {
    transform: rotate(0);
  }
  15% {
    transform: rotate(-14deg);
  }
  30% {
    transform: rotate(12deg);
  }
  45% {
    transform: rotate(-8deg);
  }
}
@keyframes ping {
  0% {
    opacity: 0.8;
    transform: scale(0.9);
  }
  100% {
    opacity: 0;
    transform: scale(1.45);
  }
}
@keyframes to-ball {
  to {
    transform: scale(0.2);
    opacity: 0;
    filter: brightness(2);
  }
}
@keyframes ball-shake {
  0%,
  100% {
    transform: rotate(0);
  }
  25% {
    transform: rotate(-18deg) translateX(-4px);
  }
  75% {
    transform: rotate(18deg) translateX(4px);
  }
}
@keyframes ball-open {
  0% {
    transform: scale(1);
    opacity: 1;
  }
  100% {
    transform: scale(1.5);
    opacity: 0;
  }
}
@keyframes ball-caught {
  0% {
    transform: scale(1);
  }
  40% {
    transform: scale(1.25);
    filter: brightness(1.4);
  }
  100% {
    transform: scale(1);
  }
}
@media (prefers-reduced-motion: reduce) {
  .inviting .ball-img,
  .ping,
  .to-ball,
  .ball-shake,
  .ball-open,
  .ball-caught {
    animation: none;
  }
  .ping {
    display: none;
  }
}
</style>
