<script setup lang="ts">
/**
 * La lucarne de la Palombière : le ciel, la lisière et les palombes, qui
 * s'envolent quand on siffle juste. `flight` change à chaque envol.
 */
defineProps<{ flight: number, birds: number, message: string }>()

/** Une palombe en trois traits, centrée sur elle-même. */
const BIRD = 'M-9 0 Q-5 -7 0 0 Q5 -7 9 0 Q4 -2 0 3 Q-4 -2 -9 0 Z'
</script>

<template>
  <figure class="m-0 w-full overflow-hidden border-4 border-#5b3d24 rounded-lg bg-#5b3d24">
    <div class="hide-window relative h-24">
      <svg viewBox="0 0 360 96" preserveAspectRatio="xMidYMid slice" class="hide-view h-full w-full" aria-hidden="true">
        <rect width="360" height="96" class="fill-#bfe0ee dark:fill-#172340" />
        <circle cx="314" cy="24" r="13" class="fill-#ffd766 dark:fill-#e8e6d8" />
        <path d="M0 70 L24 42 L42 68 L66 34 L92 70 L118 50 L140 72 L172 44 L196 70 L230 38 L256 70 L284 52 L306 72 L336 40 L360 68 V96 H0 Z" class="fill-#5d8a4e dark:fill-#1f3a2c" />
        <path d="M0 82 Q90 68 180 82 T360 78 V96 H0 Z" class="fill-#3f6b38 dark:fill-#16291f" />
        <path d="M0 62 L96 56 M60 58 L76 46" stroke="#4a301d" stroke-width="4" stroke-linecap="round" fill="none" />
        <path :d="BIRD" transform="translate(40 52)" class="fill-#4b5563 dark:fill-#cbd5e1" />
        <g :key="flight">
          <g v-for="n in birds" :key="n" :transform="`translate(${40 + (n * 67) % 300} ${18 + (n * 23) % 36})`">
            <path :d="BIRD" class="hide-bird fill-#4b5563 dark:fill-#cbd5e1" :style="{ animationDelay: `${n * 70}ms` }" />
          </g>
        </g>
        <!-- Les branchages qui cachent le chasseur. -->
        <path d="M0 0 H360 L360 8 L330 14 L300 6 L262 12 L214 4 L170 11 L122 5 L80 13 L36 6 L0 15 Z" fill="#6b4a2b" />
      </svg>
    </div>
    <figcaption class="hide-caption min-h-10 flex items-center justify-center px-2 py-1 text-center text-xs text-#fbeed5 font-semibold leading-tight" aria-live="polite">
      {{ message }}
    </figcaption>
  </figure>
</template>

<style scoped>
/* Petits écrans : la lucarne se tasse pour garder les boutons à portée. */
@media (max-height: 700px) {
  .hide-window {
    height: 3.5rem;
  }
  .hide-caption {
    min-height: 2rem;
  }
}
.hide-bird {
  animation: hide-fly 1.1s ease-out both;
}
@keyframes hide-fly {
  from {
    transform: translate(-60px, 40px) scale(0.4);
    opacity: 0;
  }
  to {
    transform: translate(0, 0) scale(1);
    opacity: 1;
  }
}
</style>
