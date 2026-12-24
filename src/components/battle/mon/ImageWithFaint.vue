<script setup lang="ts">
import { playMotion } from '~/utils/motion'

interface Props {
  /** Base id of the Shlagémon to display. */
  id: string
  /** Accessible name of the image. */
  alt: string
  shiny?: boolean
  /** Contaminé par l'anomalie : halo violet pulsé et décrochage. */
  corrupted?: boolean
  /** Forme ultra shiny. */
  ultra?: boolean
  /** Mirror the sprite horizontally (player side). */
  flipped?: boolean
  /** Play the knock-out animation. */
  fainted?: boolean
  /** True for a short time when the Shlagémon takes a hit: flashes it red. */
  flash?: boolean
  /**
   * Incremented by the parent on each manual hit: every change plays a
   * short recoil on the sprite only (HP bar and name stay still).
   */
  hitKey?: number
  /** Incremented by the parent on each auto-attack: plays a short lunge toward the opponent. */
  lungeKey?: number
}

const props = withDefaults(defineProps<Props>(), {
  shiny: false,
  corrupted: false,
  ultra: false,
  flipped: false,
  fainted: false,
  flash: false,
  hitKey: 0,
  lungeKey: 0,
})

const emit = defineEmits<{ (e: 'faintAnimEnd'): void }>()

const hitEl = ref<HTMLElement | null>(null)
/** Conteneur des ombres : rejoue le déplacement horizontal du sprite (transform/opacité seulement). */
const shadowEl = ref<HTMLElement | null>(null)

/** Couche rouge à la forme du sprite, invisible hors des coups. */
const redEl = ref<HTMLElement | null>(null)
let lastRedAt = 0
/** Deux coups plus rapprochés que ça : le rouge reste doux au lieu de clignoter. */
const RED_SPAM_MS = 320

watch(() => props.flash, (flash) => {
  if (!flash)
    return
  const now = Date.now()
  const spam = now - lastRedAt < RED_SPAM_MS
  lastRedAt = now
  playMotion(
    redEl.value,
    spam
      ? [
          { opacity: 0.4 },
          { opacity: 0.4, offset: 0.5 },
          { opacity: 0 },
        ]
      : [
          { opacity: 0 },
          { opacity: 0.68, offset: 0.2 },
          { opacity: 0 },
        ],
    {
      duration: spam ? RED_SPAM_MS : 180,
      easing: 'ease-out',
    },
  )
})

/**
 * Recoil: the sprite is pushed back and squashed, then springs back.
 * Web Animations are used so that each hit restarts the effect, even when
 * hits follow each other faster than the animation itself.
 */
watch(() => props.hitKey, (next, prev) => {
  if (next === prev)
    return
  playMotion(
    hitEl.value,
    [
      { transform: 'translateX(0) scale(1, 1)' },
      { transform: 'translateX(7px) scale(0.94, 1.04)', offset: 0.3 },
      { transform: 'translateX(-2px) scale(1.02, 0.98)', offset: 0.7 },
      { transform: 'translateX(0) scale(1, 1)' },
    ],
    { duration: 160, easing: 'ease-out' },
  )
  // L'ombre encaisse le coup : même recul, même rebond, restée au sol.
  playMotion(
    shadowEl.value,
    [
      { transform: 'translateX(0) scaleX(1)' },
      { transform: 'translateX(7px) scaleX(0.94)', offset: 0.3 },
      { transform: 'translateX(-2px) scaleX(1.02)', offset: 0.7 },
      { transform: 'translateX(0) scaleX(1)' },
    ],
    { duration: 160, easing: 'ease-out' },
  )
})

/**
 * Lunge: the attacker dashes toward its opponent and comes back. Negative X
 * points to the opponent on both sides (the player side is mirrored).
 */
watch(() => props.lungeKey, (next, prev) => {
  if (next === prev)
    return
  playMotion(
    hitEl.value,
    [
      { transform: 'translateX(0) rotate(0)' },
      { transform: 'translateX(4px) rotate(2deg)', offset: 0.2 },
      { transform: 'translateX(-18px) rotate(-5deg) scale(1.05)', offset: 0.45 },
      { transform: 'translateX(0) rotate(0)' },
    ],
    { duration: 240, easing: 'ease-in-out' },
  )
  // Le sprite se penche et se soulève : l'ombre file avec lui, s'allonge puis s'éclaircit un peu.
  playMotion(
    shadowEl.value,
    [
      { transform: 'translateX(0) scaleX(1)', opacity: 1 },
      { transform: 'translateX(4px) scaleX(1)', opacity: 1, offset: 0.2 },
      { transform: 'translateX(-18px) scaleX(1.08)', opacity: 0.75, offset: 0.45 },
      { transform: 'translateX(0) scaleX(1)', opacity: 1 },
    ],
    { duration: 240, easing: 'ease-in-out' },
  )
})

/** K.O. : le sprite saute puis est éjecté ; l'ombre le suit, rétrécit et s'efface. */
watch(() => props.fainted, (next) => {
  if (!next)
    return
  playMotion(
    shadowEl.value,
    [
      { transform: 'translateX(0) scale(1)', opacity: 1 },
      { transform: 'translateX(0) scale(0.9)', opacity: 0.6, offset: 0.2 },
      { transform: 'translateX(35%) scale(0.2)', opacity: 0 },
    ],
    { duration: 600, easing: 'cubic-bezier(0.45, 0, 0.8, 0.6)', fill: 'forwards' },
  )
})

function onAnimationEnd() {
  emit('faintAnimEnd')
}
</script>

<template>
  <div class="relative h-full w-full" :class="props.flipped ? '-scale-x-100' : ''">
    <!-- Ombre au sol : silhouette du sprite aplatie, noircie et floutée. Le conteneur .shadow-motion rejoue les déplacements du sprite (recul, élan, K.O.). -->
    <div class="ground-shadow" :class="{ out: props.fainted }" aria-hidden="true" />
    <div ref="shadowEl" class="shadow-motion" aria-hidden="true">
      <div class="sprite-shadow" :class="{ 'out': props.fainted, 'to-left': props.flipped }">
        <ShlagemonImage :id="props.id" :shiny="props.shiny" :ultra="props.ultra" class="max-h-full" />
      </div>
    </div>
    <div ref="hitEl" class="relative h-full min-h-0 w-full" :class="{ corrupted: props.corrupted }">
      <ShlagemonImage
        :id="props.id"
        :alt="props.alt"
        :shiny="props.shiny"
        :ultra="props.ultra"
        class="max-h-full"
        :class="{ faint: props.fainted }"
        @animationend="onAnimationEnd"
      />
      <div ref="redEl" class="hit-red" aria-hidden="true">
        <ShlagemonImage :id="props.id" :shiny="props.shiny" :ultra="props.ultra" class="max-h-full" :class="{ faint: props.fainted }" />
      </div>
    </div>
    <div class="dust" :class="{ active: props.fainted }" />
  </div>
</template>

<style scoped>
.ground-shadow {
  position: absolute;
  left: 50%;
  bottom: 5%;
  width: 46%;
  height: 6%;
  border-radius: 50%;
  transform: translateX(-50%);
  background: radial-gradient(ellipse at center, var(--sc-ground-shadow, rgba(15, 23, 42, 0.22)) 0%, transparent 70%);
  pointer-events: none;
  transition: opacity 0.25s ease;
}
/*
 * Silhouette au sol : même image que le sprite (jamais en shiny, la teinte est
 * noyée), écrasée vers les pieds, couchée dans le sens de la lumière, puis noircie.
 * Le sprite est mis en miroir côté joueur : on inverse l'inclinaison pour que la
 * lumière vienne du même côté pour les deux camps (ombre vers la droite à l'écran).
 */
.shadow-motion {
  position: absolute;
  inset: 0;
  pointer-events: none;
  transform-origin: 50% 100%;
  /*
   * Calque GPU permanent : sans lui, le navigateur en crée un au début de chaque
   * coup et le détruit à la fin, et la silhouette filtrée peut s'effacer le temps
   * d'être redessinée.
   */
  will-change: transform, opacity;
}
.sprite-shadow {
  position: absolute;
  inset: 0;
  pointer-events: none;
  transform-origin: 50% 100%;
  transform: translateY(-1%) skewX(-38deg) scaleY(0.26);
  filter: brightness(0) blur(2px);
  opacity: var(--sc-sprite-shadow-alpha, 0.2);
  transition: opacity 0.25s ease;
  /* Silhouette rendue dans son propre calque : le flou n'est pas recalculé à chaque coup. */
  will-change: transform;
}
.sprite-shadow.to-left {
  transform: translateY(-1%) skewX(38deg) scaleY(0.26);
}
.sprite-shadow.out,
.ground-shadow.out {
  opacity: 0;
  transition-duration: 0.2s;
}
.sprite-shadow.out {
  /* Le conteneur joue le K.O. (600 ms) ; ce fondu ne sert qu'au mouvement réduit. */
  transition-delay: 0.6s;
}
.ground-shadow.out {
  opacity: 0;
  transition-duration: 0.2s;
}
.corrupted {
  /* Halo statique (rastérisé une fois) ; seule la pulsation, en opacité, est animée. */
  filter: drop-shadow(0 0 5px rgb(192 77 255 / 0.9)) drop-shadow(0 0 16px rgb(192 77 255 / 0.5));
  animation: corrupt-glitch 5.5s steps(1) infinite;
}
.corrupted::after {
  content: '';
  position: absolute;
  inset: -6%;
  z-index: -1;
  border-radius: 50%;
  pointer-events: none;
  background: radial-gradient(closest-side, rgb(192 77 255 / 0.45), rgb(192 77 255 / 0) 100%);
  animation: corrupt-glow 2.4s ease-in-out infinite alternate;
}
/*
 * Silhouette rouge posée sur le sprite : le filtre est fixe (rendu une fois dans son
 * calque), seule l'opacité est animée à chaque coup.
 */
.hit-red {
  position: absolute;
  inset: 0;
  opacity: 0;
  pointer-events: none;
  filter: brightness(0) saturate(100%) invert(14%) sepia(99%) saturate(7404%) hue-rotate(1deg) brightness(99%)
    contrast(118%);
  will-change: opacity;
}
/* KO : petit saut, flash, puis le Shlagémon est éjecté vers l'arrière. */
.faint {
  animation: faint 0.6s cubic-bezier(0.45, 0, 0.8, 0.6) forwards;
}
.dust {
  @apply absolute left-1/2 bottom-0 h-2 w-8 pointer-events-none opacity-0;
  background: radial-gradient(ellipse at center, rgba(0, 0, 0, 0.4), transparent);
  transform: translateX(-50%) scale(0.5);
}
.dust.active {
  animation: dust 0.6s forwards;
}
@keyframes corrupt-glow {
  from {
    opacity: 0.35;
  }
  to {
    opacity: 1;
  }
}
/* Un décrochage bref de temps en temps : le sprite saute d'un cran et vire au magenta. */
@keyframes corrupt-glitch {
  0%,
  92%,
  100% {
    transform: none;
  }
  93% {
    transform: translate(-3px, 1px) skewX(-4deg);
  }
  95% {
    transform: translate(3px, -1px) skewX(3deg);
  }
  97% {
    transform: translate(-1px, 0);
  }
}
html.reduce-motion .corrupted,
html.reduce-motion .corrupted::after {
  animation: none;
}
@keyframes faint {
  0% {
    transform: translate(0, 0) rotate(0) scale(1);
    filter: brightness(1);
    opacity: 1;
  }
  20% {
    transform: translate(0, -8%) rotate(-4deg) scale(1.08);
    filter: brightness(2.5);
    opacity: 1;
  }
  100% {
    transform: translate(35%, -25%) rotate(30deg) scale(0.2);
    filter: brightness(1);
    opacity: 0;
  }
}
@keyframes dust {
  0% {
    opacity: 0.6;
    transform: translateX(-50%) scale(0.5);
  }
  100% {
    opacity: 0;
    transform: translateX(-50%) scale(1.5);
  }
}
</style>
