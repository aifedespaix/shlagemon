<script setup lang="ts">
import type { DexShlagemon } from '~/type'
import { rollCapture } from '~/utils/capture'
import { captureLevel, formatChance } from '~/utils/captureDisplay'

/**
 * Extension de capture : languette collée sous la carte de l'ennemi sauvage
 * (slot `extension` de InfoCard). La balle y sert de bouton, avec la chance et
 * la barre de chance ; les verrous (badge, plus de ball) s'y lisent aussi.
 * Gère aussi la séquence de lancer.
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

/** Saturation de l'icône : éteinte quand la capture est impossible ou verrouillée. */
const ballSaturation = computed(() =>
  ballDisabled.value || badgeLocked.value
    ? 0
    : saturation.value,
)

const label = computed(() => {
  if (phase.value === 'shrink' || phase.value === 'shake')
    return t('components.battle.Capture.label.capturing')
  if (phase.value === 'caught')
    return t('components.battle.Capture.caught')
  if (phase.value === 'escape')
    return t('components.battle.Capture.escaped')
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

/** Chance affichée, avec espace insécable : le « % » ne passe jamais à la ligne. */
const chanceText = computed(() => formatChance(chance.value))
/** Rien à afficher à droite quand un verrou ou une séquence remplace la chance. */
const showChance = computed(() => !needsBadge.value && ballCount.value > 0 && phase.value === 'idle')

/** Importance du bouton : plein seulement quand la balle conseille fortement de lancer. */
const variant = computed(() => inviting.value && !ballDisabled.value
  ? 'plain'
  : 'tonal')
const tone = computed(() => {
  if (phase.value === 'caught')
    return 'ok'
  if (phase.value === 'escape')
    return 'neutral'
  if (badgeLocked.value)
    return 'danger'
  return 'brand'
})
/** Teinte de la barre selon la chance (< 15 / 15–40 / ≥ 40 %). */
const level = computed(() => captureLevel(chance.value))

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
  <UiButton
    v-tooltip="tooltip"
    class="cap-ext"
    :class="[`level-${level}`, { inviting: inviting && !ballDisabled, locked: badgeLocked, off: ballDisabled, busy }]"
    :variant="variant"
    :tone="tone"
    native-type="button"
    :aria-label="tooltip"
    :disabled="ballDisabled && !badgeLocked && !busy"
    :aria-disabled="ballDisabled"
    @click="open"
  >
    <span class="cap-ball">
      <span v-if="inviting && !ballDisabled" class="ping" aria-hidden="true" />
      <BallIcon
        class="cap-icon"
        :ball="ball?.id"
        :size="36"
        :saturation="ballSaturation"
      />
      <span class="count" :class="ballCount > 0 ? 'ok' : 'zero'" aria-hidden="true">{{ ballCount.toLocaleString() }}</span>
    </span>
    <span class="cap-mid">
      <span class="cap-row">
        <b class="cap-label" :class="{ go: inviting }">
          <span v-if="badgeLocked" class="i-carbon-locked" aria-hidden="true" />{{ label }}
        </b>
        <em v-if="showChance" class="cap-chance">{{ chanceText }}</em>
      </span>
      <span
        class="cap-bar"
        :class="{ hatch: needsBadge }"
        role="progressbar"
        :aria-label="tooltip"
        :aria-valuemin="0"
        :aria-valuemax="100"
        :aria-valuenow="needsBadge ? 0 : Math.round(chance)"
      >
        <i v-if="busy" class="dots" aria-hidden="true"><i /><i /><i /></i>
        <template v-else-if="!needsBadge">
          <i class="fill" :style="{ width: `${Math.min(100, chance)}%` }" />
          <i class="mark" style="left: 15%" />
          <i class="mark" style="left: 40%" />
        </template>
      </span>
    </span>
  </UiButton>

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
        <span
          v-else
          :key="shake + phase"
          class="ball"
          :class="[phase === 'shake' ? 'ball-shake' : '', phase === 'escape' ? 'ball-open' : '', phase === 'caught' ? 'ball-caught' : '']"
        >
          <BallIcon :ball="usedBall?.id" :size="72" />
        </span>
        <span v-if="phase === 'escape'" class="result result-fail">{{ t('components.battle.Capture.escaped') }}</span>
        <span v-if="phase === 'caught'" class="result result-ok">{{ t('components.battle.Capture.caught') }}</span>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
/*
 * Languette sous la carte : même largeur que la carte, coins bas arrondis,
 * un seul tap. Rien ne passe à la ligne : libellé tronqué, chance insécable.
 */
.cap-ext {
  width: 100%;
  min-height: 46px;
  justify-content: flex-start;
  gap: 10px;
  padding: 5px 10px 5px 8px;
  border-top: 1px solid var(--sc-divider, rgba(15, 23, 42, 0.1));
  border-radius: 0 0 12px 12px;
  text-align: left;
  white-space: nowrap;
}
.cap-ball {
  position: relative;
  flex: none;
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
}
.inviting .cap-icon {
  animation: rock 1.6s ease-in-out infinite;
  transform-origin: 50% 90%;
}
.ping {
  position: absolute;
  inset: -2px;
  border-radius: 50%;
  border: 2px solid currentColor;
  opacity: 0;
  animation: ping 1.6s ease-out infinite;
}
.count {
  position: absolute;
  right: -6px;
  bottom: -4px;
  min-width: 18px;
  border: 1.5px solid var(--sc-ring, #fff);
  border-radius: 999px;
  padding: 0 3px;
  color: rgb(var(--brand-on));
  font-size: 10px;
  font-weight: 800;
  line-height: 15px;
  text-align: center;
}
.count.ok {
  background: rgb(var(--brand-solid));
}
.count.zero {
  background: var(--sc-danger);
  color: #fff;
}
.cap-mid {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.cap-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
}
.cap-label {
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.cap-label span {
  margin-right: 3px;
  vertical-align: -2px;
}
.cap-chance {
  flex: none;
  font-size: 14px;
  font-style: normal;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.cap-bar {
  position: relative;
  display: block;
  height: 6px;
  overflow: hidden;
  border-radius: 99px;
  background: color-mix(in srgb, currentColor 16%, transparent);
}
.cap-bar.hatch {
  background: repeating-linear-gradient(135deg, var(--sc-stripe-red-a) 0 6px, var(--sc-stripe-red-b) 6px 12px);
}
.fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 99px;
  background: currentColor;
  opacity: var(--fill-o, 0.75);
  transition: width 0.4s ease;
}
.level-low {
  --fill-o: 0.45;
}
.level-mid {
  --fill-o: 0.75;
}
.level-high {
  --fill-o: 1;
}
.mark {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1.5px;
  background: rgba(255, 255, 255, 0.8);
}
.dots {
  display: flex;
  gap: 5px;
  align-items: center;
  height: 100%;
}
.dots i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.3;
  animation: dots 1.2s infinite;
}
.dots i:nth-child(2) {
  animation-delay: 0.2s;
}
.dots i:nth-child(3) {
  animation-delay: 0.4s;
}
.cap-ext.off:not(.locked) .cap-bar {
  opacity: 0.5;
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
  display: grid;
  place-items: center;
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
@keyframes dots {
  40% {
    opacity: 1;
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
  .inviting .cap-icon,
  .dots i,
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
