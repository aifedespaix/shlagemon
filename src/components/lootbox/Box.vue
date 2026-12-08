<script setup lang="ts">
import type { LootTierId } from '~/type/lootbox'
import { tierRank } from '~/data/lootbox/tiers'

/**
 * Boîte de récompense, dessinée à plat. La couleur suit le niveau
 * (`loot-r0` à `loot-r3`), les ornements du couvercle s'ajoutent avec lui.
 */
const props = withDefaults(defineProps<{
  tier: LootTierId
  /** Couvercle levé. */
  open?: boolean
  /** Secousse avant ouverture : 0 aucune, 1 à 3 plus ou moins longue. */
  shake?: 0 | 1 | 2 | 3
}>(), { open: false, shake: 0 })

const rank = computed(() => tierRank(props.tier))
</script>

<template>
  <svg
    class="loot-box"
    :class="[`loot-r${rank}`, { 'is-open': props.open }, props.shake ? `shake-${props.shake}` : '']"
    viewBox="0 0 120 100"
    aria-hidden="true"
    focusable="false"
  >
    <rect x="12" y="44" width="96" height="50" fill="var(--lb)" stroke="var(--loot-ink)" stroke-width="3" />
    <rect x="12" y="44" width="96" height="10" fill="rgba(0,0,0,.16)" />
    <rect x="54" y="44" width="12" height="50" fill="var(--loot-ink)" opacity=".28" />
    <path d="M12 76H108" stroke="var(--loot-ink)" stroke-width="2" opacity=".25" />
    <g class="lid">
      <rect x="6" y="24" width="108" height="22" fill="var(--lb)" stroke="var(--loot-ink)" stroke-width="3" />
      <rect x="6" y="24" width="108" height="6" fill="rgba(255,255,255,.35)" />
      <rect x="54" y="24" width="12" height="22" fill="var(--loot-ink)" opacity=".28" />
      <rect x="50" y="38" width="20" height="14" fill="#fde68a" stroke="var(--loot-ink)" stroke-width="3" />
      <rect x="58" y="42" width="4" height="6" fill="var(--loot-ink)" />
      <template v-if="rank >= 2">
        <rect x="14" y="16" width="8" height="8" fill="var(--loot-ink)" />
        <rect x="98" y="16" width="8" height="8" fill="var(--loot-ink)" />
      </template>
      <path v-if="rank >= 3" d="M60 6l5 10h-10z" fill="var(--loot-ink)" />
    </g>
  </svg>
</template>

<style scoped>
.loot-box {
  width: 100%;
  height: 100%;
  overflow: visible;
}
.lid {
  transform-origin: 6% 100%;
  transition: transform 0.4s cubic-bezier(0.2, 1.1, 0.4, 1);
}
.is-open .lid {
  transform: translate(8px, -18px) rotate(-12deg);
}
.shake-1 {
  animation: shake 0.5s ease-in-out;
}
.shake-2 {
  animation: shake 0.7s ease-in-out;
}
.shake-3 {
  animation: shake 0.9s ease-in-out;
}
@keyframes shake {
  0%,
  100% {
    transform: rotate(0);
  }
  15% {
    transform: rotate(-3deg) translateX(-3px);
  }
  30% {
    transform: rotate(3deg) translateX(3px);
  }
  45% {
    transform: rotate(-4deg);
  }
  60% {
    transform: rotate(4deg);
  }
  75% {
    transform: rotate(-2deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .lid {
    transition: none;
  }
  .shake-1,
  .shake-2,
  .shake-3 {
    animation: none;
  }
}
</style>
