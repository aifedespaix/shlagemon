<script setup lang="ts">
/**
 * Premier avril : un poisson en papier collé sur les cartes de combat, et de
 * temps en temps une notification absurde. Les blagues ne touchent jamais à la
 * partie : aucune fausse perte, aucun faux achat, aucune fausse capture.
 */
const { t } = useI18n()
const notifications = useNotificationsStore()

const lines = [
  'fish',
  'pigeon',
  'terms',
  'sock',
  'mayor',
  'cloud',
  'fridge',
  'nothing',
  'april',
] as const
/** Ce qui reste à dire : chaque blague ne sort qu'une fois par session. */
const queue: string[] = [...lines]

function tell() {
  const [line] = queue.splice(Math.floor(Math.random() * queue.length), 1)
  if (line) {
    notifications.push({
      category: 'system',
      level: 1,
      text: t(`components.festival.decor.PremierAvril.${line}`),
    })
  }
}

// La première vite, pour que la blague se voie ; les suivantes restent rares.
const first = useTimeoutFn(tell, 20_000)
useIntervalFn(() => {
  if (!first.isPending.value)
    tell()
}, 4 * 60_000)

// Les cartes ne sont pas à nous : une classe sur la racine les habille le temps de la fête.
onMounted(() => document.documentElement.classList.add('poisson-avril'))
onUnmounted(() => document.documentElement.classList.remove('poisson-avril'))
</script>

<template>
  <span class="hidden" data-test="premier-avril-decor" />
</template>

<style>
/* Poisson découpé dans du papier, tenu par un bout de scotch. */
html.poisson-avril:not(.reduce-motion) .info-card::before {
  content: '';
  position: absolute;
  z-index: 4;
  top: -17px;
  right: 30px;
  width: 36px;
  height: 24px;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 36 24'%3E%3Cpath d='M2 14C7 5 19 4 26 12L34 7 32 15 34 22 26 17C19 24 7 23 2 14Z' fill='%2374b9ff' stroke='%23134e82' stroke-width='1.5' stroke-linejoin='round'/%3E%3Ccircle cx='8' cy='13' r='1.7' fill='%23134e82'/%3E%3Cpath d='M13 9q4 5 0 10M18 10q3 4 0 8' fill='none' stroke='%23134e82' stroke-width='1.2'/%3E%3Cpath d='M12 2l12 2-1 7-12-2z' fill='%23fdf1b8' opacity='.85'/%3E%3C/svg%3E")
    center / contain no-repeat;
  pointer-events: none;
  transform-origin: 50% 15%;
  animation: poisson-wiggle 3.2s ease-in-out infinite;
}
html.poisson-avril .info-card.side-player::before {
  right: auto;
  left: 52px;
}
@keyframes poisson-wiggle {
  0%,
  70%,
  100% {
    transform: rotate(-6deg);
  }
  76% {
    transform: rotate(9deg);
  }
  82% {
    transform: rotate(-12deg);
  }
  88% {
    transform: rotate(3deg);
  }
}
</style>
