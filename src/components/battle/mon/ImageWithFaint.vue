<script setup lang="ts">
import { playMotion } from '~/utils/motion'

interface Props {
  /** Base id of the Shlagémon to display. */
  id: string
  /** Accessible name of the image. */
  alt: string
  shiny?: boolean
  /** Mirror the sprite horizontally (player side). */
  flipped?: boolean
  /** Play the knock-out animation. */
  fainted?: boolean
  /** Brief white flash when the Shlagémon takes a hit. */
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
  flipped: false,
  fainted: false,
  flash: false,
  hitKey: 0,
  lungeKey: 0,
})

const emit = defineEmits<{ (e: 'faintAnimEnd'): void }>()

const hitEl = ref<HTMLElement | null>(null)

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
})

function onAnimationEnd() {
  emit('faintAnimEnd')
}
</script>

<template>
  <div class="relative h-full w-full" :class="props.flipped ? '-scale-x-100' : ''">
    <!-- Ombre au sol : silhouette du sprite aplatie, noircie et floutée. Fixe pendant les bonds, s'efface au K.O. -->
    <div class="ground-shadow" :class="{ out: props.fainted }" aria-hidden="true" />
    <div class="sprite-shadow" :class="{ 'out': props.fainted, 'to-left': props.flipped }" aria-hidden="true">
      <ShlagemonImage :id="props.id" class="max-h-full" />
    </div>
    <div ref="hitEl" class="relative h-full min-h-0 w-full" :class="{ 'hit-flash': props.flash }">
      <ShlagemonImage
        :id="props.id"
        :alt="props.alt"
        :shiny="props.shiny"
        class="max-h-full"
        :class="{ faint: props.fainted }"
        @animationend="onAnimationEnd"
      />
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
.sprite-shadow {
  position: absolute;
  inset: 0;
  pointer-events: none;
  transform-origin: 50% 100%;
  transform: translateY(-1%) skewX(-38deg) scaleY(0.26);
  filter: brightness(0) blur(2px);
  opacity: var(--sc-sprite-shadow-alpha, 0.2);
  transition: opacity 0.25s ease;
}
.sprite-shadow.to-left {
  transform: translateY(-1%) skewX(38deg) scaleY(0.26);
}
.sprite-shadow.out,
.ground-shadow.out {
  opacity: 0;
  transition-duration: 0.2s;
}
.ground-shadow.out {
  opacity: 0;
  transition-duration: 0.2s;
}
.hit-flash {
  animation: hit-flash 0.12s ease-out;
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
@keyframes hit-flash {
  from {
    filter: brightness(2.2) saturate(0.4);
  }
  to {
    filter: brightness(1) saturate(1);
  }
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
