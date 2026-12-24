<script setup lang="ts">
import type { LootGift, LootRarity, LootTierId } from '~/type/lootbox'
import type { SynthSfxKind } from '~/utils/synthSfx'
import { allItems } from '~/data/items'
import { tierRank } from '~/data/lootbox/tiers'
import { lootOpenAction } from '~/utils/lootOpenFlow'

/**
 * Animation d'ouverture d'une boîte. Plus la meilleure rareté est haute, plus
 * la mise en scène est longue et riche :
 *
 * - Suspense : la boîte tremble de plus en plus fort, un halo à la couleur du
 *   niveau gonfle, des « tocs » s'accélèrent et un son de charge monte. Durée
 *   0,9 s (commun) à 2,6 s (légendaire), sans révéler la rareté.
 * - Éclat : flash, ondes, gerbe de paillettes, le couvercle saute.
 * - Défilé : les cadeaux arrivent du moins rare au plus rare ; avant un épique
 *   ou un légendaire, une respiration puis une apothéose (flash, gerbe,
 *   fanfare ; pluie de confettis et rayons pour un légendaire).
 * - Animations réduites : pas de suspense ni de particules, cadeaux en liste,
 *   mais les sons restent.
 *
 * Tout passe par `transform` / `opacity`. Le tirage est déjà fait quand
 * l'animation commence : « Passer » (ou un toucher sur la scène) affiche tout.
 */
const props = defineProps<{
  tier: LootTierId
  /** Lance le tirage (appelé une seule fois, à l'ouverture). */
  roll?: () => LootGift[] | null
  /** Cadeaux d'une ouverture déjà faite : l'animation se joue d'elle-même. */
  replay?: LootGift[]
}>()

const emit = defineEmits<{
  (e: 'done', gifts: LootGift[]): void
}>()

const { t } = useI18n()
const { fmt } = useNumberFormat()
const audio = useAudioStore()
const reduced = useReducedMotion()

type Phase = 'closed' | 'opening' | 'reveal' | 'done'
interface Burst { id: number, rarity: LootRarity, count: number, reach: number, mode: 'burst' | 'fall' }

const phase = ref<Phase>('closed')
/** Vrai si la boîte n'existe plus au moment d'ouvrir : plus de bouton Ouvrir. */
const missing = ref(false)
const gifts = ref<LootGift[]>([])
const shown = ref(0)
const lidOpen = ref(false)
const sweep = ref<LootRarity | null>(null)
const bursts = ref<Burst[]>([])
const flash = ref<{ id: number, rarity: LootRarity, strong: boolean } | null>(null)
const rays = ref<LootRarity | null>(null)
/** Nombre de marches allumées sur l'échelle de rareté. */
const ladder = ref(0)
const hit = ref<{ id: number, strong: boolean } | null>(null)
let burstId = 0
const timers: ReturnType<typeof setTimeout>[] = []

/** Durée du suspense avant l'éclat, selon la meilleure rareté. */
const CHARGE_MS = [900, 1300, 1900, 2600] as const
/** Particules du premier éclat, puis de l'apothéose. */
const BURST_COUNT = [8, 12, 18, 24] as const
const APOTHEOSIS_COUNT = [0, 0, 26, 46] as const

const rank = computed(() => tierRank(props.tier))
const best = computed(() => Math.max(0, ...gifts.value.map(g => g.rarity)) as LootRarity)
const charge = computed(() => CHARGE_MS[best.value])
const visible = computed(() => gifts.value.slice(0, shown.value))
const announcement = computed(() => phase.value === 'done'
  ? t('components.lootbox.OpenView.announce', {
      list: gifts.value.map(g => `${fmt(g.qty)} ${giftLabel(g)}`).join(', '),
    })
  : '')

function giftLabel(g: LootGift): string {
  if (g.kind === 'cosmetic')
    return t(`data.cosmetics.${g.id}`)
  return g.kind === 'currency'
    ? t(`components.lootbox.Gift.currency.${g.currency}`)
    : t(allItems.find(i => i.id === g.id)?.name ?? g.id)
}

function later(fn: () => void, ms: number) {
  timers.push(setTimeout(fn, ms))
}
function clearTimers() {
  timers.splice(0).forEach(clearTimeout)
}
onBeforeUnmount(clearTimers)

function sfx(kind: SynthSfxKind) {
  audio.playSynthSfx(kind)
}

const jingles = [
  'lootNormal',
  'lootRare',
  'lootEpic',
  'lootLegendary',
] as const
function reveal(i: number) {
  shown.value = i + 1
  const g = gifts.value[i]
  const last = i === gifts.value.length - 1
  // Seul le meilleur cadeau a droit à sa pleine fanfare : les autres restent brefs.
  sfx(jingles[last
    ? g.rarity
    : Math.min(g.rarity, 1)])
}

function burst(rarity: LootRarity, count: number, reach: number, mode: Burst['mode'] = 'burst') {
  if (reduced.value)
    return
  bursts.value.push({
    id: ++burstId,
    rarity,
    count,
    reach,
    mode,
  })
  // Les gerbes terminées sont retirées : le DOM ne grossit pas.
  const id = burstId
  later(() => (bursts.value = bursts.value.filter(b => b.id !== id)), 3200)
}

function doFlash(rarity: LootRarity, strong: boolean) {
  if (!reduced.value)
    flash.value = { id: ++burstId, rarity, strong }
}

/** Coup de la scène : un petit sursaut à l'éclat, plus net à l'apothéose. */
function doHit(strong: boolean) {
  if (reduced.value)
    return
  // On retire la classe un instant pour que l'animation redémarre.
  hit.value = null
  later(() => (hit.value = { id: ++burstId, strong }), 20)
}

function finish() {
  clearTimers()
  ladder.value = best.value + 1
  lidOpen.value = true
  sweep.value = null
  shown.value = gifts.value.length
  phase.value = 'done'
  if (!reduced.value && best.value >= 3)
    rays.value = 3
  emit('done', gifts.value)
}

/** Les « tocs » du suspense s'accélèrent. */
function scheduleTicks(total: number) {
  let at = 120
  let gap = 230
  while (at < total - 150) {
    later(() => sfx('lootTick'), at)
    at += gap
    gap = Math.max(70, gap * 0.82)
  }
}

function play(list: LootGift[]) {
  gifts.value = list
  phase.value = 'opening'
  const top = best.value
  const wait = reduced.value ? 0 : charge.value

  if (!reduced.value) {
    // Échelle de rareté : une marche s'allume à chaque palier, jusqu'à la meilleure.
    for (let i = 0; i <= top; i++) {
      later(() => {
        ladder.value = i + 1
        sfx(`lootStep${i}` as SynthSfxKind)
      }, wait * (top === 0
        ? 0.45
        : 0.18 + 0.62 * (i / top)))
    }
    scheduleTicks(wait)
    // Le son de charge se cale pour culminer pile à l'éclat.
    const long = top >= 2
    later(() => sfx(long ? 'lootChargeBig' : 'lootCharge'), Math.max(0, wait - (long ? 2000 : 1000)))
  }

  later(() => {
    lidOpen.value = true
    phase.value = 'reveal'
    sfx('lootBurst')
    doHit(top >= 2)
    burst(top, BURST_COUNT[top], 120 + top * 22)
    doFlash(top, false)
    let at = reduced.value ? 60 : 380
    list.forEach((g, i) => {
      const last = i === list.length - 1
      if (!reduced.value && last && g.rarity >= 2) {
        // Respiration, trait de couleur, puis apothéose au moment de la révélation.
        at += g.rarity >= 3
          ? 750
          : 520
        const when = at
        later(() => (sweep.value = g.rarity), when - 420)
        later(() => {
          burst(g.rarity, APOTHEOSIS_COUNT[g.rarity], 190 + g.rarity * 15)
          sfx('lootBoom')
          doFlash(g.rarity, true)
          doHit(true)
          if (g.rarity >= 3) {
            rays.value = 3
            burst(3, 34, 170, 'fall')
          }
        }, when)
      }
      later(() => reveal(i), at)
      at += reduced.value
        ? 90
        : (i === list.length - 2
            ? 430
            : 330)
    })
    later(finish, at + (top >= 3
      ? 900
      : 350))
  }, wait)
}

/** Posé dès le premier appui : un double appui ne peut pas rouvrir (ni débiter) deux fois. */
let started = false

function start() {
  if (!props.roll)
    return
  started = true
  sfx('lootGrab')
  const list = props.roll()
  if (list)
    play(list)
  else
    missing.value = true
}

/**
 * Un seul geste pour la boîte, le bouton « Ouvrir » et la scène : fermée elle
 * s'ouvre avec l'animation, pendant l'animation un nouvel appui l'écourte.
 */
function activate() {
  const action = lootOpenAction(phase.value, started, missing.value)
  if (action === 'start')
    start()
  else if (action === 'skip')
    finish()
}

onMounted(() => {
  if (props.replay?.length)
    play(props.replay)
})
</script>

<template>
  <div class="open-view">
    <div
      class="stage"
      :class="[`loot-r${rank}`, { 'is-dim': phase === 'opening' && !reduced, 'is-hit': hit && !hit.strong, 'is-hit-strong': hit?.strong }]"
      @click="activate"
    >
      <div v-if="!reduced" class="fx" aria-hidden="true">
        <span v-if="phase === 'opening'" class="halo" :style="{ '--charge': `${charge}ms` }" />
        <svg v-if="rays !== null" class="rays loot-r3" viewBox="-160 -160 320 320">
          <path
            v-for="n in 12"
            :key="n"
            d="M0 0L-12-160L12-160Z"
            fill="var(--lc)"
            :transform="`rotate(${n * 30})`"
          />
        </svg>
        <template v-if="flash">
          <span :key="`f${flash.id}`" class="flash" :class="[`loot-r${flash.rarity}`, { 'is-strong': flash.strong }]" />
          <span :key="`a${flash.id}`" class="ring" :class="`loot-r${flash.rarity}`" />
          <span v-if="flash.strong" :key="`b${flash.id}`" class="is-late ring" :class="`loot-r${flash.rarity}`" />
        </template>
        <LootboxSparkles
          v-for="b in bursts"
          :key="b.id"
          class="loot-fx"
          :class="`loot-r${b.rarity}`"
          :rarity="b.rarity"
          :count="b.count"
          :reach="b.reach"
          :mode="b.mode"
        />
      </div>
      <ol v-if="phase !== 'closed' && !reduced" class="ladder" aria-hidden="true">
        <li
          v-for="n in 4"
          :key="n"
          class="step"
          :class="[`loot-r${n - 1}`, { 'is-on': ladder >= n }]"
        />
      </ol>
      <span v-if="sweep !== null" :key="sweep" class="sweep" :class="`loot-r${sweep}`" aria-hidden="true" />
      <button
        type="button"
        class="box"
        :class="{
          'is-small': phase !== 'closed',
          'is-idle': phase === 'closed' && !reduced,
          'is-charging': phase === 'opening' && !reduced,
          'is-popped': phase === 'reveal' && !reduced,
        }"
        :style="{ '--charge': `${charge}ms` }"
        :disabled="missing"
        :aria-label="t('components.lootbox.OpenView.openAria')"
      >
        <LootboxBox :tier="props.tier" :open="lidOpen" />
      </button>
      <p v-if="phase === 'closed'" class="hint">
        {{ missing ? t('components.lootbox.OpenView.missing') : t('components.lootbox.OpenView.hint') }}
      </p>
      <ul class="gifts" :class="{ 'is-list': reduced }">
        <LootboxGift v-for="(g, i) in visible" :key="i" :gift="g" :row="reduced" :class="reduced ? '' : 'pop'" />
      </ul>
    </div>
    <div class="foot">
      <slot v-if="phase === 'closed' && missing" name="done" />
      <UiButton
        v-else-if="phase === 'closed'"
        variant="plain"
        tone="brand"
        size="lg"
        class="grow"
        @click.stop="activate"
      >
        {{ t('components.lootbox.OpenView.open') }}
      </UiButton>
      <UiButton
        v-else-if="phase !== 'done'"
        variant="ghost"
        tone="neutral"
        @click="finish"
      >
        {{ t('components.lootbox.OpenView.skip') }}
      </UiButton>
      <slot v-else name="done" />
    </div>
    <p class="sr-only" role="status" aria-live="polite">
      {{ announcement }}
    </p>
  </div>
</template>

<style scoped>
/* Échelle de rareté : quatre barres plates qui s'allument une à une. */
.ladder {
  position: relative;
  z-index: 1;
  display: flex;
  gap: 6px;
  width: 168px;
  padding: 0;
  margin: 0;
  list-style: none;
}
.step {
  flex: 1;
  height: 6px;
  background: rgb(128 128 128 / 0.3);
  transform-origin: bottom;
  transition: background 0.1s;
}
.step.is-on {
  background: var(--lc);
  animation: step-on 0.35s cubic-bezier(0.2, 1.6, 0.4, 1);
}
@keyframes step-on {
  0% {
    transform: scaleY(3.2);
  }
  100% {
    transform: none;
  }
}
/* Suspense : la scène s'assombrit un peu, la boîte ressort. */
.stage::before {
  content: '';
  position: absolute;
  inset: -8px;
  background: radial-gradient(circle at 50% 46%, transparent 20%, rgb(0 0 0 / 0.38) 100%);
  opacity: 0;
  transition: opacity 0.5s ease-out;
  pointer-events: none;
}
.stage.is-dim::before {
  opacity: 1;
}
.stage.is-hit {
  animation: hit 0.28s ease-out;
}
.stage.is-hit-strong {
  animation: hit-strong 0.42s ease-out;
}
@keyframes hit {
  0%,
  100% {
    transform: none;
  }
  30% {
    transform: translateY(4px);
  }
  60% {
    transform: translateY(-2px);
  }
}
@keyframes hit-strong {
  0%,
  100% {
    transform: none;
  }
  15% {
    transform: translate(-5px, 4px);
  }
  35% {
    transform: translate(5px, -4px);
  }
  55% {
    transform: translate(-3px, 2px);
  }
  75% {
    transform: translate(2px, -1px);
  }
}
.open-view {
  display: flex;
  flex-direction: column;
  min-height: 0;
  gap: 12px;
}
.stage {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 330px;
}
.fx {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
.box {
  position: relative;
  z-index: 1;
  width: 150px;
  height: 130px;
  padding: 0;
  background: none;
  border: 0;
  cursor: pointer;
  transition: transform 0.5s cubic-bezier(0.2, 1, 0.3, 1);
  will-change: transform;
}
.box:focus-visible {
  outline: 3px solid currentColor;
  outline-offset: 4px;
}
.box:disabled {
  cursor: default;
}
.box.is-small {
  transform: scale(0.6);
  margin: -18px 0;
}
.box.is-idle {
  animation: bob 2.2s ease-in-out infinite;
}
@keyframes bob {
  50% {
    transform: translateY(-5px);
  }
}
/* Suspense : secousses d'amplitude croissante, la boîte gonfle un peu. */
.box.is-charging {
  animation: charge var(--charge) cubic-bezier(0.5, 0, 0.9, 0.6) forwards;
}
@keyframes charge {
  0% {
    transform: scale(0.6) rotate(0);
  }
  10% {
    transform: scale(0.61) translateX(-1px) rotate(-1deg);
  }
  20% {
    transform: scale(0.62) translateX(2px) rotate(1.5deg);
  }
  30% {
    transform: scale(0.63) translateX(-3px) rotate(-2.5deg);
  }
  40% {
    transform: scale(0.65) translateX(4px) rotate(3deg);
  }
  50% {
    transform: scale(0.66) translateX(-5px) rotate(-4deg);
  }
  60% {
    transform: scale(0.68) translateX(6px) rotate(5deg);
  }
  70% {
    transform: scale(0.7) translateX(-7px) rotate(-6deg);
  }
  80% {
    transform: scale(0.72) translateX(8px) rotate(6deg);
  }
  90% {
    transform: scale(0.74) translateX(-8px) rotate(-6deg);
  }
  100% {
    transform: scale(0.76) rotate(0);
  }
}
/* Éclat : la boîte rebondit et se tasse à sa taille de repos. */
.box.is-popped {
  animation: popped 0.6s cubic-bezier(0.2, 1.3, 0.4, 1) both;
}
@keyframes popped {
  0% {
    transform: scale(0.76);
  }
  25% {
    transform: scale(0.52, 0.66);
  }
  60% {
    transform: scale(0.66, 0.56);
  }
  100% {
    transform: scale(0.6);
  }
}
.halo {
  position: absolute;
  left: 50%;
  top: 46%;
  width: 190px;
  height: 190px;
  margin: -95px 0 0 -95px;
  border-radius: 50%;
  background: var(--lb);
  opacity: 0;
  animation: halo var(--charge) ease-in forwards;
}
@keyframes halo {
  0% {
    opacity: 0;
    transform: scale(0.3);
  }
  60% {
    opacity: 0.22;
  }
  100% {
    opacity: 0.3;
    transform: scale(1.35);
  }
}
.flash {
  position: absolute;
  left: 50%;
  top: 46%;
  width: 380px;
  height: 380px;
  margin: -190px 0 0 -190px;
  border-radius: 50%;
  background: var(--lc);
  opacity: 0;
  animation: flash 0.5s ease-out;
}
.flash.is-strong {
  animation-name: flash-strong;
  animation-duration: 0.8s;
}
@keyframes flash {
  0% {
    opacity: 0.4;
    transform: scale(0.2);
  }
  100% {
    opacity: 0;
    transform: scale(1.5);
  }
}
@keyframes flash-strong {
  0% {
    opacity: 0.6;
    transform: scale(0.2);
  }
  100% {
    opacity: 0;
    transform: scale(2.2);
  }
}
.ring {
  position: absolute;
  left: 50%;
  top: 46%;
  width: 120px;
  height: 120px;
  margin: -60px 0 0 -60px;
  border: 4px solid var(--lc);
  border-radius: 50%;
  opacity: 0;
  animation: ring 0.75s cubic-bezier(0.1, 0.7, 0.3, 1);
}
.ring.is-late {
  animation-delay: 0.14s;
  animation-duration: 0.95s;
}
@keyframes ring {
  0% {
    opacity: 0.95;
    transform: scale(0.3);
  }
  100% {
    opacity: 0;
    transform: scale(3.2);
  }
}
.rays {
  position: absolute;
  left: 50%;
  top: 46%;
  width: 340px;
  height: 340px;
  margin: -170px 0 0 -170px;
  opacity: 0;
  animation:
    rays-in 0.8s ease-out forwards,
    spin 22s linear infinite;
}
@keyframes rays-in {
  to {
    opacity: 0.22;
  }
}
@keyframes spin {
  to {
    rotate: 360deg;
  }
}
.hint {
  font-size: 13px;
  opacity: 0.7;
}
.gifts {
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  width: 100%;
  padding: 0;
}
.gifts.is-list {
  flex-direction: column;
  flex-wrap: nowrap;
  gap: 6px;
}
.pop {
  animation: pop 0.5s cubic-bezier(0.2, 1.5, 0.4, 1) both;
}
@keyframes pop {
  0% {
    opacity: 0;
    transform: translateY(-70px) scale(0.3) rotate(-8deg);
  }
  60% {
    opacity: 1;
  }
  100% {
    transform: none;
  }
}
.sweep {
  position: absolute;
  left: 0;
  right: 0;
  top: 46%;
  height: 6px;
  background: var(--lc);
  transform-origin: left;
  pointer-events: none;
  animation: sweep 0.7s ease-out forwards;
}
@keyframes sweep {
  0% {
    transform: scaleX(0);
    opacity: 1;
  }
  60% {
    transform: scaleX(1);
    opacity: 1;
  }
  100% {
    transform: scaleX(1);
    opacity: 0;
  }
}
.foot {
  display: flex;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
}
.grow {
  flex: 1;
}
/* Les animations réduites sont aussi neutralisées globalement (styles/animations.css). */
</style>
