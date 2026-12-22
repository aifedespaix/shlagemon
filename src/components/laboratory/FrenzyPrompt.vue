<script setup lang="ts">
/**
 * Tir frénétique actif mais rien n'est enfoncé : on montre le geste. À la souris, la consigne colle
 * au viseur ; au doigt, une empreinte qui s'écrase en bas de l'écran. Rien ne capte les tirs.
 */
const props = defineProps<{
  touch: boolean
  /** Viseur en pourcentage de l'écran (null : masqué, la consigne se centre). */
  aim: { x: number, y: number } | null
}>()

const { t } = useI18n()

const anchor = computed(() => props.touch || !props.aim
  ? { x: 50, y: 56 }
  : props.aim)
/** Souris près du bas : la consigne passe au-dessus du viseur pour ne pas couvrir le tableau de bord. */
const above = computed(() => !props.touch && anchor.value.y > 60)
</script>

<template>
  <div
    class="frenzy-prompt pointer-events-none absolute z-20"
    :style="{ left: `clamp(8.5rem, ${anchor.x}%, 100% - 8.5rem)`, top: `${anchor.y}%` }"
    aria-hidden="true"
    data-frenzy-prompt
  >
    <span class="ring-in" />
    <span class="ring-in ring-late" />
    <div class="card" :class="touch ? 'is-touch' : above ? 'is-above' : ''">
      <svg v-if="touch" viewBox="0 0 64 72" class="glyph h-16 w-14">
        <circle class="print" cx="27" cy="14" r="12" />
        <path
          class="hand"
          d="M21 15a6 6 0 0 1 12 0v22l15 4c5 1.500 7 5 6 10l-3 14c-1 3-3 5-7 5H29c-3 0-5-1-7-4L11 50c-3-4 3-10 7-6l3 3Z"
        />
      </svg>
      <svg v-else viewBox="0 0 48 66" class="glyph h-14 w-10">
        <rect class="body" x="3" y="3" width="42" height="60" rx="21" />
        <path class="button" d="M3 27V24C3 12 12 3 24 3v24Z" />
        <path class="lines" d="M3 27h42M24 3v24" />
      </svg>
      <span class="label">{{ t(`components.panel.Laboratory.frenzy.${touch ? 'holdTouch' : 'holdMouse'}`) }}</span>
    </div>
  </div>
</template>

<style scoped>
/* Court délai : entre deux clics rapprochés, la consigne ne clignote pas. */
.frenzy-prompt {
  width: 0;
  height: 0;
  animation: appear 120ms ease-out 140ms both;
}
.ring-in {
  position: absolute;
  top: -3rem;
  left: -3rem;
  width: 6rem;
  height: 6rem;
  border: 3px solid #fcd34d;
  border-radius: 50%;
  box-shadow: 0 0 12px rgb(251 191 36 / 0.7);
  opacity: 0.8;
}
.card {
  position: absolute;
  top: 3.75rem;
  left: 0;
  display: flex;
  width: 16rem;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  transform: translateX(-50%);
}
/* Au doigt : le bout de l'index se pose pile au centre des anneaux. */
.card.is-touch {
  top: -0.8rem;
  margin-left: 0.28rem;
}
.card.is-above {
  top: auto;
  bottom: 3.75rem;
  flex-direction: column-reverse;
}
.glyph {
  overflow: visible;
  filter: drop-shadow(0 2px 6px rgb(2 6 23));
}
.hand,
.body {
  fill: #fff;
  stroke: #0f172a;
  stroke-width: 2.5;
  stroke-linejoin: round;
}
.button {
  fill: #f59e0b;
}
.lines {
  fill: none;
  stroke: #0f172a;
  stroke-width: 2.5;
}
.print {
  fill: rgb(251 191 36 / 0.6);
  stroke: #fcd34d;
  stroke-width: 2;
}
.label {
  border-radius: 999px;
  background: #fbbf24;
  padding: 0.5rem 0.875rem;
  color: #1c1917;
  font-size: 0.875rem;
  font-weight: 800;
  line-height: 1.2;
  text-align: center;
  text-transform: uppercase;
  box-shadow: 0 4px 16px rgb(2 6 23 / 0.6);
}
@keyframes appear {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
/* Le geste : on enfonce, et on RESTE enfoncé (longue tenue avant de remonter). */
@media (prefers-reduced-motion: no-preference) {
  .ring-in {
    animation: ring-in 1.6s ease-out infinite;
  }
  .ring-late {
    animation-delay: 0.8s;
  }
  .hand {
    animation: press 1.6s ease-in-out infinite;
  }
  .print,
  .button {
    animation: light 1.6s ease-in-out infinite;
  }
}
@media (prefers-reduced-motion: reduce) {
  .ring-late {
    display: none;
  }
}
@keyframes ring-in {
  from {
    opacity: 0;
    transform: scale(1.5);
  }
  30% {
    opacity: 1;
  }
  to {
    opacity: 0;
    transform: scale(0.45);
  }
}
@keyframes press {
  0%,
  100% {
    transform: translateY(8px);
  }
  20%,
  80% {
    transform: translateY(0);
  }
}
@keyframes light {
  0%,
  100% {
    opacity: 0.25;
  }
  20%,
  80% {
    opacity: 1;
  }
}
</style>
