<script setup lang="ts">
/**
 * Effet de la potion du roi sur le Shlagémon touché : onde plate, éclats qui
 * partent du sprite, chiffre « +X » (soin) ou « −X » (dégâts) et mention de
 * l'objet. Purement décoratif : le résultat est aussi annoncé par le bouton.
 */
const props = defineProps<{
  kind: 'heal' | 'hit'
  amount: number
}>()

const { t } = useI18n()

const sparks = Array.from({ length: 8 }, (_, i) => ({
  angle: i * 45 + (i % 2
    ? 12
    : 0),
  dist: 46 + (i % 3) * 14,
  delay: (i % 4) * 40,
}))
const sign = computed(() => props.kind === 'heal'
  ? '+'
  : '−')
</script>

<template>
  <div class="potion-fx" :class="`is-${kind}`" aria-hidden="true">
    <span class="wash" />
    <span class="ring" />
    <span class="ring ring-2" />
    <span
      v-for="(s, i) in sparks"
      :key="i"
      class="spark"
      :style="{ '--a': `${s.angle}deg`, '--d': `${s.dist}px`, 'animation-delay': `${s.delay}ms` }"
    >
      {{ kind === 'heal' ? '+' : '' }}
    </span>
    <span class="amount">{{ sign }}<UiNum :value="amount" /></span>
    <span class="caption">{{ t(`components.battle.PotionFx.${kind}`) }}</span>
  </div>
</template>

<style scoped>
.potion-fx {
  --c: #22c55e;
  position: absolute;
  inset: 0;
  z-index: 110;
  pointer-events: none;
  display: grid;
  place-items: center;
  container-type: size;
}
.potion-fx.is-hit {
  --c: #ef4444;
}
.potion-fx > * {
  grid-area: 1 / 1;
}
.wash {
  width: 100%;
  height: 100%;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--c) 55%, transparent), transparent);
  opacity: 0;
  animation: wash 1.1s ease-out forwards;
}
.ring {
  width: 40%;
  aspect-ratio: 1;
  border-radius: 9999px;
  border: 4px solid var(--c);
  opacity: 0;
  animation: ring 0.9s ease-out forwards;
}
.ring-2 {
  animation-delay: 0.18s;
  border-width: 2px;
}
.spark {
  font-size: 22px;
  font-weight: 900;
  line-height: 1;
  color: var(--c);
  width: 10px;
  height: 10px;
  text-align: center;
  background: var(--c);
  opacity: 0;
  animation: spark 0.9s ease-out forwards;
}
.is-heal .spark {
  background: none;
  width: auto;
  height: auto;
}
.amount {
  align-self: center;
  font-size: 34px;
  font-weight: 900;
  color: #fff;
  -webkit-text-stroke: 5px var(--c);
  paint-order: stroke fill;
  white-space: nowrap;
  opacity: 0;
  animation: amount 1.8s cubic-bezier(0.2, 0.9, 0.3, 1) forwards;
}
.caption {
  align-self: center;
  margin-top: 64px;
  padding: 1px 8px;
  border-radius: 9999px;
  background: var(--c);
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
  opacity: 0;
  animation: caption 1.8s ease-out forwards;
}
.is-hit .wash {
  animation-name: wash, hit-shake;
  animation-duration: 1.1s, 0.4s;
}
@keyframes wash {
  0% {
    opacity: 0;
  }
  15% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
@keyframes ring {
  0% {
    opacity: 0.95;
    transform: scale(0.3);
  }
  100% {
    opacity: 0;
    transform: scale(2.4);
  }
}
@keyframes spark {
  0% {
    opacity: 0;
    transform: rotate(var(--a)) translateX(0) rotate(calc(-1 * var(--a)));
  }
  15% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: rotate(var(--a)) translateX(var(--d)) rotate(calc(-1 * var(--a))) translateY(-24px);
  }
}
@keyframes amount {
  0% {
    opacity: 0;
    transform: translateY(14px) scale(0.5);
  }
  15% {
    opacity: 1;
    transform: translateY(-6px) scale(1.35);
  }
  30% {
    transform: translateY(-14px) scale(1);
  }
  75% {
    opacity: 1;
    transform: translateY(-26px) scale(1);
  }
  100% {
    opacity: 0;
    transform: translateY(-44px) scale(1);
  }
}
@keyframes caption {
  0% {
    opacity: 0;
    transform: translateY(6px);
  }
  18%,
  75% {
    opacity: 1;
    transform: translateY(0);
  }
  100% {
    opacity: 0;
  }
}
@keyframes hit-shake {
  0%,
  100% {
    transform: translateX(0);
  }
  20% {
    transform: translateX(-8px);
  }
  40% {
    transform: translateX(7px);
  }
  60% {
    transform: translateX(-5px);
  }
  80% {
    transform: translateX(3px);
  }
}
html.reduce-motion .ring,
html.reduce-motion .spark {
  display: none;
}
html.reduce-motion .wash {
  animation: wash-still 1.1s linear forwards;
}
html.reduce-motion .amount {
  animation: still 1.8s linear forwards;
  transform: translateY(-20px);
}
html.reduce-motion .caption {
  animation: still 1.8s linear forwards;
}
@keyframes wash-still {
  0%,
  60% {
    opacity: 0.6;
  }
  100% {
    opacity: 0;
  }
}
@keyframes still {
  0%,
  75% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
</style>

<style>
html.reduce-motion .potion-fx .ring,
html.reduce-motion .potion-fx .spark {
  display: none;
}
html.reduce-motion .potion-fx .wash,
html.reduce-motion .potion-fx .amount,
html.reduce-motion .potion-fx .caption {
  animation-name: potion-still !important;
  transform: none;
}
@keyframes potion-still {
  0%,
  75% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}
</style>
