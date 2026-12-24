<script setup lang="ts">
import type { DexShlagemon } from '~/type'
import type { CaptureState } from '~/utils/captureProgress'
import { toast } from '~/modules/toast'
import { NET_FACTOR } from '~/stores/throwables'
import { ballColors } from '~/utils/ball'
import { rollCapture } from '~/utils/capture'
import { captureLevel, formatChance } from '~/utils/captureDisplay'
import { getDuplicateOutcome } from '~/utils/captureInterest'
import { captureResultSfx, captureShakeSfx } from '~/utils/captureSfx'
import { buildCaptureLockTip, buildCaptureTip } from '~/utils/captureTip'
import { arenaTravelAction } from '~/utils/notificationActions'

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
  /** Scène de combat dans laquelle l'animation est téléportée. */
  overlayTarget?: HTMLElement | null
  /** Zone de l'ennemi : point d'arrivée de la balle. */
  enemyArea?: HTMLElement | null
  /** Conteneur du raccourci au pouce (au-dessus de la carte du joueur) ; absent = pas de raccourci. */
  shortcutTarget?: HTMLElement | null
}>()
const emit = defineEmits<{
  (e: 'finished', success: boolean): void
  /** Vrai pendant toute la séquence : l'ennemi réel est masqué derrière la balle. */
  (e: 'update:capturing', value: boolean): void
  /** Étape de la tentative (null au repos) : la carte de l'ennemi s'y adapte. */
  (e: 'update:state', value: CaptureState | null): void
}>()

type Phase = 'idle' | 'throw' | 'land' | 'shake' | 'escape' | 'caught'

/** Vol de la balle, du bas de la scène jusqu'à l'ennemi. */
const THROW_MS = 750
/** Le mon est aspiré dans la balle. */
const LAND_MS = 520
/** Pause avant la première secousse. */
const SETTLE_MS = 200
/** Une secousse et son temps de repos. */
const SHAKE_MS = 750
/** Durée du « boum » à la capture. */
const END_MS = 900
/** La balle s'ouvre et le mon en ressort en grossissant, avant la fin d'un échec. */
const ESCAPE_MS = 850
/** Le vrai sprite reprend la place un peu avant la fin de la sortie (il se fond sous la copie). */
const HANDOFF_MS = 600

const inventory = useInventoryStore()
const ballStore = useBallStore()
const audio = useAudioStore()
const dex = useShlagedexStore()
const anomaly = useAnomalyStore()
const zoneStore = useZoneStore()
const { t } = useI18n()
const { fmt } = useNumberFormat()

const enemyRef = toRef(props, 'enemy')
const enemyHpRef = toRef(props, 'enemyHp')
const { ball, ballCount, chance, netGain, needsBadge, tooWeak, neededBall, interest, saturation, inviting } = useCaptureStatus(enemyRef, enemyHpRef)

/** Effet d'une capture sur l'exemplaire déjà possédé (doublon), sinon null. */
const duplicate = computed(() => props.enemy
  ? getDuplicateOutcome(props.enemy, dex.shlagemons, anomaly.maxRarity, anomaly.levelLossPerRarity)
  : null)
/** Rappel discret dans l'infobulle : ce que coûte ou rapporte un doublon. */
const duplicateHint = computed(() => {
  const outcome = duplicate.value
  if (!outcome)
    return ''
  if (outcome.kind === 'rarity') {
    if (outcome.levelDelta > 0)
      return t('components.battle.Capture.duplicate.rarityUp', { n: outcome.gain, lvl: outcome.levelDelta })
    return outcome.levelDelta < 0
      ? t('components.battle.Capture.duplicate.rarity', { n: outcome.gain, loss: -outcome.levelDelta })
      : t('components.battle.Capture.duplicate.rarityFree', { n: outcome.gain })
  }
  return t(`components.battle.Capture.duplicate.${outcome.kind}`)
})

const phase = ref<Phase>('idle')
const shake = ref(0)
const capturedEnemy = ref<DexShlagemon | null>(null)
const usedBall = ref(ball.value)
const cooldown = ref(false)
const timers: ReturnType<typeof setTimeout>[] = []
/** Points de départ et d'arrivée de la balle, en pixels dans la scène. */
const path = ref({
  sx: 0,
  sy: 0,
  ex: 0,
  ey: 0,
  ew: 0,
  eh: 0,
})

/** Mesure le trajet : départ en bas au milieu de la scène, arrivée au centre de l'ennemi. */
function measurePath() {
  const scene = props.overlayTarget
  const area = props.enemyArea
  if (!scene || !area) {
    path.value = {
      sx: 0,
      sy: 0,
      ex: 0,
      ey: 0,
      ew: 0,
      eh: 0,
    }
    return
  }
  const s = scene.getBoundingClientRect()
  const a = area.getBoundingClientRect()
  path.value = {
    sx: s.width / 2,
    sy: s.height * 0.94,
    ex: a.left - s.left + a.width / 2,
    ey: a.top - s.top + a.height * 0.55,
    ew: a.width,
    eh: a.height,
  }
}
/** Teinte de la ball lancée : le mon en prend la couleur en étant aspiré. */
const tint = computed(() => (ballColors[usedBall.value?.id ?? 'shlageball'] ?? ballColors.shlageball).top)
const pathStyle = computed(() => ({
  '--tint': tint.value,
  '--sx': `${path.value.sx}px`,
  '--sy': `${path.value.sy}px`,
  '--ex': `${path.value.ex}px`,
  '--ey': `${path.value.ey}px`,
  '--ew': `${path.value.ew}px`,
  '--eh': `${path.value.eh}px`,
}))

const busy = computed(() => phase.value !== 'idle')
/** Lancer, aspiration ou secousses : la languette est verrouillée et vivante. */
const working = computed(() => ['throw', 'land', 'shake'].includes(phase.value))
const ballDisabled = computed(() =>
  busy.value || cooldown.value || ballCount.value <= 0 || props.enemyHp <= 0 || props.playerHp <= 0,
)
/** Sans ball, le bouton reste actif : il ouvre le choix de ball et l'achat. */
const canPickBall = computed(() =>
  !busy.value && !cooldown.value && ballCount.value <= 0 && props.enemyHp > 0 && props.playerHp > 0,
)
/** Verrou de badge : le bouton reste cliquable pour expliquer pourquoi. */
const badgeLocked = computed(() => needsBadge.value && ballCount.value > 0 && !ballDisabled.value)
/** Balle trop faible pour ce niveau : le bouton reste cliquable et ouvre le choix de balle. */
const weakLocked = computed(() => tooWeak.value && ballCount.value > 0 && !ballDisabled.value)
/** Un verrou (badge ou balle) remplace la chance : la balle n'est pas lancée au clic. */
const locked = computed(() => badgeLocked.value || weakLocked.value)
/** Barre hachurée : la capture est impossible tant que le verrou n'est pas levé. */
const blocked = computed(() => needsBadge.value || tooWeak.value)

/** Saturation de l'icône : éteinte quand la capture est impossible ou verrouillée. */
const ballSaturation = computed(() =>
  (ballDisabled.value && !busy.value) || locked.value
    ? 0
    : saturation.value,
)

const label = computed(() => {
  if (phase.value === 'throw' || phase.value === 'land' || phase.value === 'shake')
    return t('components.battle.Capture.label.wait')
  if (phase.value === 'caught')
    return t('components.battle.Capture.caught')
  if (phase.value === 'escape')
    return t('components.battle.Capture.escaped')
  if (ballCount.value <= 0)
    return t('components.battle.Capture.label.noBall')
  if (needsBadge.value)
    return t('components.battle.Capture.label.badge')
  if (tooWeak.value)
    return t('components.battle.Capture.label.tooWeak')
  if (inviting.value)
    return t('components.battle.Capture.label.go')
  if (interest.value)
    return t('components.battle.Capture.label.weaken')
  if (duplicate.value)
    return t('components.battle.Capture.label.owned')
  return t('components.battle.Capture.label.throw')
})

/** Chance affichée, avec espace insécable : le « % » ne passe jamais à la ligne. */
const chanceText = computed(() => formatChance(chance.value))
/** Rien à afficher à droite quand un verrou ou une séquence remplace la chance. */
// Filet en place : la chance reste visible pendant le lancer, pour voir ce qu'il change.
const showChance = computed(() => !blocked.value && ballCount.value > 0
  && (phase.value === 'idle' || (netGain.value !== null && working.value)))
/** Ce que le filet ajoute : en points, ou le multiplicateur quand l'arrondi ne bouge pas. */
const netText = computed(() => netGain.value
  ? `+${netGain.value}`
  : `×${fmt(NET_FACTOR)}`)

/** Importance du bouton : plein seulement quand la balle conseille fortement de lancer. */
const variant = computed(() => inviting.value && !ballDisabled.value
  ? 'plain'
  : 'tonal')
const tone = computed(() => {
  if (phase.value === 'caught')
    return 'ok'
  if (phase.value === 'escape')
    return 'neutral'
  if (locked.value)
    return 'danger'
  return 'brand'
})
/** Teinte de la barre selon la chance (< 15 / 15–40 / ≥ 40 %). */
const level = computed(() => captureLevel(chance.value))

/** Texte accessible (une phrase par information), lu par les lecteurs d'écran. */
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
  if (tooWeak.value && props.enemy) {
    return neededBall.value
      ? t('components.battle.Capture.tooWeak', {
          level: props.enemy.lvl,
          ball: t(neededBall.value.name),
        })
      : t('components.battle.Capture.tooWeakGeneric')
  }
  const base = t('components.battle.Capture.capture', {
    chance: Math.round(chance.value),
  })
  return duplicateHint.value
    ? `${base}. ${duplicateHint.value}`
    : base
})
/** Raison courte d'un verrou (quelques mots), ou null quand la capture est possible. */
const lockText = computed(() => {
  if (cooldown.value)
    return t('components.battle.Capture.tip.cooldown')
  if (ballCount.value <= 0)
    return t('components.battle.Capture.label.noBall')
  if (props.playerHp <= 0)
    return t('components.battle.Capture.tip.playerKo')
  if (props.enemyHp <= 0)
    return t('components.battle.Capture.tip.ko')
  if (needsBadge.value)
    return t('components.battle.Capture.label.badge')
  if (tooWeak.value)
    return t('components.battle.Capture.label.tooWeak')
  return null
})
/** Infobulle condensée : tuile (probabilité, rareté, niveau, balls) ou verrou en quelques mots. */
const tooltipContent = computed(() => ({
  content: lockText.value
    ? buildCaptureLockTip(lockText.value)
    : buildCaptureTip({
        chance: chance.value,
        duplicate: duplicate.value,
        balls: ballCount.value,
        labels: {
          capture: t('components.battle.Capture.tip.capture'),
          rarity: t('components.battle.Capture.tip.rarity'),
          level: t('components.battle.Capture.tip.level'),
          fresh: t('components.battle.Capture.tip.fresh'),
          max: t('components.battle.Capture.tip.max'),
          shiny: t('components.battle.Capture.tip.shiny'),
        },
      }),
  html: true,
  popperClass: 'capture-tip',
  // Sous la languette : au-dessus, elle masquerait le nom et la jauge de la carte.
  placement: 'bottom',
  // Toujours active, quel que soit l'état (repos, tentative, verrou, délai) : jamais de `disabled`
  // ni de triggers vides, sinon floating/disabled coupent le survol.
  triggers: ['hover', 'focus', 'touch'],
}))

/** Publie l'étape en cours à la carte de l'ennemi. */
function publish(phaseName: CaptureState['phase'], n: number, shakes: number) {
  emit('update:state', {
    phase: phaseName,
    n,
    shakes,
  })
}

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
  // Plus de ball en main : on ouvre le choix, qui propose d'aller en acheter.
  if (props.enemy && props.enemyHp > 0 && props.playerHp > 0 && !cooldown.value && ballCount.value <= 0) {
    audio.playSynthSfx('capLock')
    ballStore.open(props.enemy.lvl)
    return
  }
  if (!id || !props.enemy || !ball.value || ballCount.value <= 0 || props.enemyHp <= 0 || props.playerHp <= 0) {
    audio.playSynthSfx('capLock')
    return
  }
  if (needsBadge.value) {
    audio.playSynthSfx('capLock')
    // Pop-up with a shortcut to the arena of the village, instead of a dead end.
    toast.warning(t('components.battle.CaptureLimitModal.notification', { level: props.enemy.lvl }), {
      category: 'combat',
      level: 2,
      action: arenaTravelAction(zoneStore.currentId),
    })
    return
  }
  // Balle trop faible : on ne gaspille pas la balle, on propose d'en changer.
  if (tooWeak.value) {
    audio.playSynthSfx('capLock')
    ballStore.open(props.enemy.lvl)
    return
  }
  capturedEnemy.value = props.enemy
  usedBall.value = ball.value
  const success = rollCapture(props.enemy, ball.value)
  // Mise en scène seulement : le résultat est déjà tiré. Une capture réussie fait
  // toujours trois secousses ; un échec s'arrête après la première, la deuxième ou la troisième.
  const shakes = success
    ? 3
    : 1 + Math.floor(Math.random() * 3)
  inventory.remove(id)
  useStatsStore().recordThrow(id, props.enemy.base.id, success, chance.value)
  props.stopBattle()
  measurePath()
  audio.playSynthSfx('capThrow')
  shake.value = 0
  phase.value = 'throw'
  // La balle se pose : le vrai sprite est masqué et remplacé par sa copie, aspirée dans la balle.
  later(() => {
    phase.value = 'land'
    audio.playSynthSfx('capSuck')
    publish('land', 0, shakes)
    emit('update:capturing', true)
  }, THROW_MS)
  const firstShake = THROW_MS + LAND_MS + SETTLE_MS
  publish('throw', 0, shakes)
  for (let i = 1; i <= shakes; i++) {
    later(() => {
      phase.value = 'shake'
      shake.value = i
      audio.playSynthSfx(captureShakeSfx(i))
      publish('shake', i, shakes)
    }, firstShake + (i - 1) * SHAKE_MS)
  }
  const resultAt = firstShake + shakes * SHAKE_MS
  later(() => {
    phase.value = success ? 'caught' : 'escape'
    publish(success ? 'caught' : 'escape', shakes, shakes)
    audio.playSynthSfx(captureResultSfx({
      success,
      duplicate: !!duplicate.value,
      shiny: !!capturedEnemy.value?.isShiny,
    }))
    // Évadé : la copie du mon ressort de la balle, puis le vrai sprite prend le relais en dessous.
    if (!success)
      later(() => emit('update:capturing', false), HANDOFF_MS)
  }, resultAt)
  later(() => finish(success), resultAt + (success ? END_MS : ESCAPE_MS))
}

function finish(success: boolean) {
  // Économe : une Master ratée contre une anomalie peut être rendue.
  const spent = usedBall.value
  if (!success && spent?.id === 'master-shlag' && Math.random() * 100 < useResistanceStore().refundPct) {
    inventory.add('master-shlag', 1, { toast: true })
    toast.info(t('components.battle.Capture.refund'), { category: 'combat', level: 0 })
  }
  if (success && capturedEnemy.value)
    dex.captureEnemy(capturedEnemy.value, { zoneId: zoneStore.currentId })
  capturedEnemy.value = null
  phase.value = 'idle'
  emit('update:state', null)
  emit('update:capturing', false)
  emit('finished', success)
  if (success) {
    cooldown.value = true
    later(() => (cooldown.value = false), 1000)
  }
}

onBeforeUnmount(() => {
  clearTimers()
  if (busy.value) {
    emit('update:capturing', false)
    emit('update:state', null)
  }
})

defineExpose({ open })
</script>

<template>
  <UiButton
    v-tooltip="tooltipContent"
    class="cap-ext"
    :class="[`level-${level}`, { inviting: inviting && !ballDisabled, locked, nobal: ballCount <= 0, off: ballDisabled && !busy, busy, working, caught: phase === 'caught', escaped: phase === 'escape' }]"
    :variant="variant"
    :tone="tone"
    native-type="button"
    :aria-label="tooltip"
    :aria-disabled="ballDisabled && !canPickBall"
    @click="open"
  >
    <span class="cap-ball">
      <span v-if="inviting && !ballDisabled" class="ping" aria-hidden="true" />
      <BallIcon
        class="cap-icon"
        :ball="ball?.id"
        :size="36"
        :saturation="ballSaturation"
        :sparkle="phase === 'caught'"
      />
      <span class="count" :class="ballCount > 0 ? 'ok' : 'zero'" aria-hidden="true">{{ fmt(ballCount) }}</span>
    </span>
    <span class="cap-mid">
      <span class="cap-row">
        <b class="cap-label" :class="{ go: inviting }">
          <span v-if="locked || working" class="i-carbon-locked" aria-hidden="true" />
          <span v-else-if="phase === 'caught'" class="i-carbon-checkmark" aria-hidden="true" />
          <span v-else-if="phase === 'escape'" class="i-carbon-close" aria-hidden="true" />{{ label }}
        </b>
        <span v-if="showChance" class="cap-odds">
          <em :key="String(netGain !== null)" class="cap-chance" :class="{ netted: netGain !== null }" data-test="capture-chance">
            <span v-if="netGain !== null" class="i-shlag:net" aria-hidden="true" />{{ chanceText }}
          </em>
          <!-- Ce que le filet vient d'ajouter s'affiche un instant, sans prendre de place. -->
          <span v-if="netGain !== null" :key="netText" class="cap-gain" aria-hidden="true">{{ netText }}</span>
        </span>
      </span>
      <span
        class="cap-bar"
        :class="{ hatch: blocked }"
        role="progressbar"
        :aria-label="tooltip"
        :aria-valuemin="0"
        :aria-valuemax="100"
        :aria-valuenow="blocked ? 0 : Math.round(chance)"
      >
        <i v-if="busy && phase !== 'caught' && phase !== 'escape'" class="stripe" aria-hidden="true" />
        <template v-else-if="!blocked">
          <i class="fill" :style="{ width: `${Math.min(100, chance)}%` }" />
          <i
            v-if="netGain"
            class="gain"
            :style="{ left: `${Math.max(0, chance - netGain)}%`, width: `${netGain}%` }"
          />
          <i class="mark" style="left: 15%" />
          <i class="mark" style="left: 40%" />
        </template>
      </span>
    </span>
  </UiButton>

  <!-- Raccourci au pouce : même action que la languette, au-dessus de la carte du joueur. -->
  <Teleport v-if="shortcutTarget" :to="shortcutTarget">
    <UiButton
      v-tooltip="tooltipContent"
      class="cap-quick"
      :class="[{ inviting: inviting && !ballDisabled, locked, nobal: ballCount <= 0, off: ballDisabled, busy }]"
      :variant="variant"
      :tone="tone"
      native-type="button"
      :aria-label="tooltip"
      :aria-disabled="ballDisabled && !canPickBall"
      data-test="capture-shortcut"
      @click="open"
    >
      <span class="cap-ball">
        <BallIcon
          class="cap-icon"
          :ball="ball?.id"
          :size="48"
          :saturation="ballSaturation"
        />
        <span class="count" :class="ballCount > 0 ? 'ok' : 'zero'" aria-hidden="true">{{ fmt(ballCount) }}</span>
        <span v-if="locked" class="quick-lock i-carbon-locked" aria-hidden="true" />
      </span>
    </UiButton>
  </Teleport>

  <Teleport :to="overlayTarget ?? 'body'" :disabled="!overlayTarget">
    <div v-if="busy && enemy" class="capture-overlay" :style="pathStyle" aria-live="polite">
      <!-- Z-order, du fond vers l'avant : sprite aspiré, balle, mon qui ressort, anneau, résultat. -->
      <span v-if="phase === 'land'" class="absorb" aria-hidden="true">
        <span class="to-ball">
          <BattleMonImageWithFaint
            :id="enemy.base.id"
            :alt="t(enemy.base.name)"
            :shiny="enemy.isShiny"
            :ultra="enemy.isUltra"
          />
        </span>
      </span>
      <!-- Trajectoire : x en linéaire, y en parabole, la balle tourne sur elle-même. -->
      <div class="fly-x" :class="{ landed: phase !== 'throw' }">
        <div class="fly-y">
          <span class="ball" :class="[`ball-${phase}`]">
            <span :key="`${phase}${shake}`" class="ball-body" :class="phase === 'shake' ? 'ball-shake' : ''">
              <BallIcon :ball="usedBall?.id" :size="60" :sparkle="phase === 'caught'" />
            </span>
          </span>
        </div>
      </div>
      <span v-if="phase === 'escape'" class="absorb emerge" aria-hidden="true">
        <span class="from-ball">
          <BattleMonImageWithFaint
            :id="enemy.base.id"
            :alt="t(enemy.base.name)"
            :shiny="enemy.isShiny"
            :ultra="enemy.isUltra"
          />
        </span>
      </span>
      <span v-if="phase === 'caught' || phase === 'escape'" class="burst" :class="`burst-${phase}`" aria-hidden="true" />
      <span v-if="phase === 'escape'" class="result result-fail">{{ t('components.battle.Capture.escaped') }}</span>
      <span v-if="phase === 'caught'" class="result result-ok">{{ t('components.battle.Capture.caught') }}</span>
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
.cap-odds {
  position: relative;
  flex: none;
}
/* Sous filet, la chance passe en pastille turquoise : ça se voit sans lire. */
.cap-chance.netted {
  display: flex;
  align-items: center;
  gap: 3px;
  border-radius: 99px;
  background: #0f766e;
  color: #fff;
  padding: 0 6px 0 4px;
  font-size: 13px;
  line-height: 17px;
  animation: net-pop 0.45s cubic-bezier(0.2, 0.9, 0.3, 1.6) 0.5s both;
}
/* Posé sur la pastille (la carte rogne ce qui dépasse) : le gain d'abord, puis la chance. */
.cap-gain {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  border-radius: 99px;
  background: #fff;
  box-shadow: inset 0 0 0 2px #0f766e;
  color: #0f766e;
  font-size: 13px;
  font-weight: 900;
  pointer-events: none;
  animation: net-gain 1.6s ease-out 0.5s both;
}
@keyframes net-gain {
  0% {
    opacity: 0;
    scale: 0.6;
  }
  15% {
    opacity: 1;
    scale: 1.25;
  }
  30%,
  80% {
    opacity: 1;
    scale: 1;
  }
  100% {
    opacity: 0;
  }
}
@keyframes net-pop {
  0% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.45);
  }
  100% {
    transform: scale(1);
  }
}
.gain {
  position: absolute;
  top: 0;
  bottom: 0;
  background: #14b8a6;
  transition:
    left 0.4s ease,
    width 0.4s ease;
}
.cap-chance {
  display: block;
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
/* Tentative en cours : bande animée, anneau qui tourne autour de la balle, curseur d'attente. */
.cap-ext.working {
  cursor: progress;
  background: repeating-linear-gradient(
    135deg,
    color-mix(in srgb, rgb(var(--brand-solid)) 18%, var(--sc-glass-strong)) 0 10px,
    color-mix(in srgb, rgb(var(--brand-solid)) 8%, var(--sc-glass-strong)) 10px 20px
  );
  background-size: 28px 28px;
  animation: cap-slide 1s linear infinite;
}
.cap-ext.working .count {
  display: none;
}
.cap-ext.working .cap-ball::before {
  content: '';
  position: absolute;
  inset: -3px;
  border: 2.5px solid color-mix(in srgb, rgb(var(--brand-solid)) 25%, transparent);
  border-top-color: rgb(var(--brand-solid));
  border-radius: 50%;
  animation: cap-spin 0.8s linear infinite;
}
.cap-ext.working .cap-icon {
  animation: rock 0.75s ease-in-out infinite;
  transform-origin: 50% 90%;
}
.stripe {
  display: block;
  height: 100%;
  background: repeating-linear-gradient(135deg, currentColor 0 6px, transparent 6px 12px);
  background-size: 17px 17px;
  opacity: 0.55;
  animation: cap-slide 0.7s linear infinite;
}
/* Résultat : la languette prend la couleur du verdict. */
.cap-ext.caught {
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
  animation: cap-flash 0.5s;
}
.cap-ext.escaped {
  background: var(--sc-fail);
  color: #fff;
  animation: cap-nope 0.45s;
}
.cap-ext.caught .cap-label,
.cap-ext.escaped .cap-label {
  font-size: 14px;
}
.cap-ext.off:not(.locked) .cap-bar {
  opacity: 0.5;
}
/* Plus de ball : allure éteinte, mais le clic ouvre le choix de ball. */
.cap-ext.nobal:not(.busy),
.cap-quick.nobal:not(.busy),
.cap-ext.off:not(.busy):not(.locked),
.cap-quick.off:not(.busy):not(.locked) {
  border-color: var(--btn-disabled-line);
  background: var(--btn-disabled-bg);
  color: var(--btn-disabled-ink);
  cursor: not-allowed;
}
.cap-ext.nobal:not(.busy),
.cap-quick.nobal:not(.busy) {
  cursor: pointer;
}
/* Raccourci : bouton rond de 72 px, sous le pouce, plat comme la languette, léger retour à l'appui. */
.cap-quick {
  flex: none;
  width: 72px;
  min-width: 72px;
  height: 72px;
  min-height: 72px;
  padding: 0;
  justify-content: center;
  border-radius: 50%;
  /* Contour net : le rond doit se lire comme un bouton sur le décor clair. */
  border: 2px solid currentColor;
  touch-action: manipulation;
  transition: transform 0.12s ease;
}
.cap-quick:active:not(:disabled) {
  transform: scale(0.92);
}
.cap-quick .cap-ball {
  width: 48px;
  height: 48px;
}
.cap-quick .count {
  right: -9px;
  bottom: -7px;
  min-width: 22px;
  font-size: 12px;
  line-height: 19px;
}
.quick-lock {
  position: absolute;
  left: -8px;
  top: -8px;
  font-size: 16px;
}
.cap-quick.inviting .cap-icon {
  animation: rock 1.6s ease-in-out infinite;
  transform-origin: 50% 90%;
}
.cap-quick.off:not(.locked) {
  opacity: 0.5;
}

.capture-overlay {
  position: absolute;
  inset: 0;
  /* Sous les cartes d'infos (z-index 10 dans la scène) : elles restent lisibles. */
  z-index: 5;
  pointer-events: auto;
  overflow: hidden;
}
/* Les trois couches se positionnent par la même origine : le coin haut gauche de la scène. */
.fly-x,
.fly-y {
  position: absolute;
  top: 0;
  left: 0;
}
/* Position d'arrivée par défaut : sans animation (mouvement réduit), la balle est déjà sur l'ennemi. */
.fly-x {
  transform: translateX(var(--ex));
  animation: fly-x 0.75s linear;
}
.fly-y {
  transform: translateY(var(--ey));
  animation: fly-y 0.75s linear;
}
.fly-x.landed,
.fly-x.landed .fly-y {
  animation: none;
}
.ball {
  display: grid;
  place-items: center;
  margin: -30px 0 0 -30px;
  width: 60px;
  height: 60px;
  transform-origin: 50% 50%;
}
.ball-throw {
  animation: spin 0.75s cubic-bezier(0.3, 0.2, 0.6, 1) forwards;
}
.ball-land {
  animation: settle 0.52s ease-out;
}
.ball-body {
  display: grid;
  place-items: center;
  transform-origin: 50% 90%;
}
.ball-shake {
  animation: ball-shake 0.75s ease-in-out;
}
.ball-caught .ball-body {
  animation: ball-caught 0.65s ease-out forwards;
}
.ball-escape {
  animation: ball-open 0.5s ease-out forwards;
}
.absorb {
  position: absolute;
  left: calc(var(--ex) - var(--ew) / 2);
  top: calc(var(--ey) - var(--eh) * 0.55);
  width: var(--ew);
  height: var(--eh);
  pointer-events: none;
}
/* Sprite ET ombre rétrécissent ensemble, vers le centre de la balle (origine = point d'arrivée de la balle). */
.to-ball {
  display: block;
  width: 100%;
  height: 100%;
  transform-origin: 50% 55%;
  animation: to-ball 0.5s cubic-bezier(0.5, 0, 0.75, 0.5) both;
}
.from-ball {
  display: block;
  width: 100%;
  height: 100%;
  transform-origin: 50% 55%;
  animation: from-ball 0.6s cubic-bezier(0.2, 0.7, 0.3, 1) both;
}
/* Anneau plat qui s'étend : « boum » à la capture, ouverture à la fuite. */
.burst {
  position: absolute;
  left: var(--ex);
  top: var(--ey);
  width: 60px;
  height: 60px;
  margin: -30px 0 0 -30px;
  border: 3px solid rgb(var(--brand-solid));
  border-radius: 50%;
  opacity: 0;
  animation: burst 0.65s ease-out;
}
.burst-escape {
  border-color: var(--sc-fail);
  animation-duration: 0.5s;
}
.result {
  position: absolute;
  left: var(--ex);
  top: calc(var(--ey) + 44px);
  transform: translateX(-50%);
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

@keyframes fly-x {
  from {
    transform: translateX(var(--sx));
  }
  to {
    transform: translateX(var(--ex));
  }
}
/* Monte vite, retombe sur l'ennemi : une vraie parabole. */
@keyframes fly-y {
  0% {
    transform: translateY(var(--sy));
    animation-timing-function: cubic-bezier(0.2, 0.7, 0.4, 1);
  }
  45% {
    transform: translateY(calc(var(--ey) - 70px));
    animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.4);
  }
  100% {
    transform: translateY(var(--ey));
  }
}
@keyframes spin {
  from {
    transform: rotate(0) scale(1.35);
  }
  to {
    transform: rotate(900deg) scale(1);
  }
}
/* Rebond à l'arrivée, puis la balle « avale » : petite gonfle à la fin de l'aspiration. */
@keyframes settle {
  0% {
    transform: translateY(-14px);
  }
  25% {
    transform: translateY(4px);
  }
  70% {
    transform: translateY(0) scale(1);
  }
  88% {
    transform: scale(1.18);
  }
  100% {
    transform: scale(1);
  }
}
/* Le mon rétrécit d'un trait vers le centre de la balle : flash blanc, teinte de la balle, puis disparition. */
@keyframes to-ball {
  0% {
    transform: scale(1);
    opacity: 1;
    filter: none;
  }
  30% {
    transform: scale(0.8) rotate(-4deg);
    opacity: 1;
    filter: brightness(2.2) saturate(0.2) drop-shadow(0 0 10px var(--tint));
  }
  85% {
    transform: scale(0.1) rotate(-14deg);
    opacity: 1;
    filter: brightness(1.8) saturate(0.3) drop-shadow(0 0 12px var(--tint));
  }
  100% {
    transform: scale(0.02) rotate(-18deg);
    opacity: 0;
    filter: brightness(2) saturate(0) drop-shadow(0 0 12px var(--tint));
  }
}
/* Le mon jaillit de la balle : petit, blanc, il grossit avec un léger dépassement. */
@keyframes from-ball {
  0% {
    transform: scale(0.02) rotate(14deg);
    opacity: 0;
    filter: brightness(2) saturate(0) drop-shadow(0 0 14px var(--tint));
  }
  45% {
    transform: scale(1.14);
    opacity: 1;
    filter: brightness(1.8) saturate(0.4) drop-shadow(0 0 10px var(--tint));
  }
  70% {
    transform: scale(0.95);
    filter: brightness(1.1);
  }
  100% {
    transform: scale(1);
    filter: none;
  }
}
@keyframes ball-shake {
  0%,
  100% {
    transform: rotate(0);
  }
  12% {
    transform: rotate(-24deg) translateX(-4px);
  }
  30% {
    transform: rotate(22deg) translateX(4px);
  }
  44% {
    transform: rotate(-10deg);
  }
  56% {
    transform: rotate(5deg);
  }
  66% {
    transform: rotate(0);
  }
}
@keyframes ball-caught {
  0% {
    transform: scale(1);
  }
  30% {
    transform: scale(1.22);
    filter: brightness(1.5);
  }
  100% {
    transform: scale(1);
  }
}
@keyframes ball-open {
  0% {
    transform: scale(1);
    opacity: 1;
  }
  100% {
    transform: scale(1.7);
    opacity: 0;
  }
}
@keyframes burst {
  0% {
    opacity: 0.9;
    transform: scale(0.8);
  }
  100% {
    opacity: 0;
    transform: scale(2.6);
  }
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
@keyframes cap-slide {
  to {
    background-position: 28px 0;
  }
}
@keyframes cap-spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes cap-flash {
  from {
    filter: brightness(1.35);
  }
}
@keyframes cap-nope {
  0%,
  100% {
    transform: translateX(0);
  }
  20% {
    transform: translateX(-4px);
  }
  45% {
    transform: translateX(4px);
  }
  70% {
    transform: translateX(-2px);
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
html.reduce-motion .inviting .cap-icon,
html.reduce-motion .cap-quick.inviting .cap-icon,
html.reduce-motion .stripe,
html.reduce-motion .cap-ext.working,
html.reduce-motion .cap-ext.working .cap-ball::before,
html.reduce-motion .cap-ext.working .cap-icon,
html.reduce-motion .cap-ext.caught,
html.reduce-motion .cap-ext.escaped,
html.reduce-motion .ping,
html.reduce-motion .fly-x,
html.reduce-motion .fly-y,
html.reduce-motion .ball-throw,
html.reduce-motion .ball-land,
html.reduce-motion .ball-shake,
html.reduce-motion .ball-caught .ball-body,
html.reduce-motion .ball-escape,
html.reduce-motion .to-ball,
html.reduce-motion .from-ball,
html.reduce-motion .burst {
  animation: none;
}
/* Sans mouvement : le mon disparaît à l'entrée, apparaît à la sortie, sans transition. */
html.reduce-motion .to-ball {
  opacity: 0;
}
html.reduce-motion .ping {
  display: none;
}
html.reduce-motion .ball-escape {
  opacity: 0;
}
</style>
