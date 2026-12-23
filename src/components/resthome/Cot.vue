<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import type { BedPhase } from '~/utils/innBeds'

/**
 * Un lit vu de côté. Le Shlagémon saute dedans, bâille, bascule sur l'oreiller
 * et la couette remonte ; au réveil la couette redescend, il s'assoit,
 * s'étire et saute hors du lit.
 */
defineProps<{ mon: DexShlagemon | null, phase?: BedPhase, delay?: number }>()
const { t } = useI18n()
</script>

<template>
  <div class="cot" :class="[mon ? phase : 'free']" :style="{ '--delay': `${delay ?? 0}ms` }">
    <i class="head" /><i class="mat" /><i class="pillow" />
    <div v-if="mon" :key="mon.id" class="sl">
      <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="object-contain" />
    </div>
    <i :key="mon?.id ?? 'free'" class="blanket" />
    <span v-if="mon && phase !== 'waking'" class="zz" aria-hidden="true">
      <i>z</i><i>z</i><i>z</i>
    </span>
    <span v-if="mon && phase === 'waking'" class="spark" aria-hidden="true">!</span>
  </div>
</template>

<style scoped>
.cot {
  position: relative;
  width: 5.75rem;
  height: 100%;
  max-height: 4.75rem;
  flex: none;
}
.head {
  position: absolute;
  left: 0;
  bottom: 6%;
  width: 9%;
  height: 72%;
  background: #6d4a3a;
  border-radius: 5px 5px 0 0;
}
.mat {
  position: absolute;
  left: 5%;
  right: 0;
  bottom: 10%;
  height: 26%;
  background: #f2e3bd;
  border-radius: 6px;
}
.pillow {
  position: absolute;
  left: 9%;
  bottom: 33%;
  width: 27%;
  height: 15%;
  background: #fff8e6;
  border-radius: 50%;
}
.blanket {
  position: absolute;
  z-index: 2;
  left: 41%;
  right: 0;
  bottom: 10%;
  height: 40%;
  background: #8a3a55;
  border-top: 3px solid #b05672;
  border-radius: 45% 10px 8px 8px / 80% 10px 8px 8px;
  transform-origin: right bottom;
}
/* Couché : la tête sur l'oreiller, le reste sous la couette. */
.sl {
  --lie: translate(0, 0) rotate(-72deg);
  position: absolute;
  z-index: 1;
  left: 16%;
  bottom: 20%;
  height: 70%;
  aspect-ratio: 1;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  transform: var(--lie);
}
.sl :deep(img) {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}
.cot.free > * {
  opacity: 0.3;
}
.zz {
  position: absolute;
  z-index: 3;
  left: 40%;
  top: 2%;
  display: flex;
  align-items: flex-end;
  gap: 1px;
  color: #f2e3bd;
  font-weight: 800;
  line-height: 1;
}
.zz i {
  font-style: normal;
  font-size: 0.65rem;
}
.zz i:nth-child(2) {
  font-size: 0.8rem;
  transform: translateY(-3px);
}
.zz i:nth-child(3) {
  font-size: 0.95rem;
  transform: translateY(-7px);
}
.spark {
  position: absolute;
  z-index: 3;
  left: 62%;
  top: 0;
  color: #f5c15a;
  font-size: 1.4rem;
  font-weight: 900;
  line-height: 1;
  opacity: 0;
}

/* Les animations (les durées sont reprises par BED_ANIM dans RestHome.vue). */
.asleep .sl {
  animation: breathe 4s ease-in-out infinite;
}
.asleep .zz i {
  animation: zz 2.7s ease-in-out infinite;
}
.asleep .zz i:nth-child(2) {
  animation-delay: 0.45s;
}
.asleep .zz i:nth-child(3) {
  animation-delay: 0.9s;
}
.entering .sl {
  animation: lie-down 1.9s ease-in-out var(--delay) both;
}
.entering .blanket {
  animation: tuck-in 1.9s ease-out var(--delay) both;
}
.entering .zz {
  animation: appear 0.3s ease-out calc(var(--delay) + 1.7s) both;
}
.waking .sl {
  animation: get-up 1.9s ease-in-out both;
}
.waking .blanket {
  animation: fold-back 1.9s ease-in-out both;
}
.waking .spark {
  animation: spark 1.9s ease-out both;
}
@keyframes lie-down {
  0% {
    opacity: 0;
    transform: translate(45%, -55%) rotate(12deg);
  }
  18% {
    opacity: 1;
    transform: translate(18%, -35%) rotate(4deg);
  }
  30% {
    transform: translate(8%, 6%) scale(1.14, 0.84);
  }
  40% {
    transform: translate(8%, -8%) scale(0.95, 1.06);
  }
  48% {
    transform: translate(8%, 0) scale(1);
  }
  /* Bâillement. */
  60% {
    transform: translate(8%, -4%) scale(0.92, 1.14);
  }
  68% {
    transform: translate(8%, 0) scale(1);
  }
  88% {
    transform: translate(0, 0) rotate(-78deg);
  }
  100% {
    opacity: 1;
    transform: var(--lie);
  }
}
@keyframes tuck-in {
  0%,
  72% {
    transform: scaleX(0.22);
  }
  100% {
    transform: scaleX(1);
  }
}
@keyframes fold-back {
  0% {
    transform: scaleX(1);
  }
  22%,
  100% {
    transform: scaleX(0.22);
  }
}
@keyframes get-up {
  0% {
    opacity: 1;
    transform: var(--lie);
  }
  /* Petit sursaut. */
  10% {
    transform: translate(0, -8%) rotate(-66deg);
  }
  34% {
    transform: translate(8%, 0) rotate(6deg);
  }
  40% {
    transform: translate(8%, 0) rotate(0deg);
  }
  /* Grand étirement, d'un côté puis de l'autre. */
  52% {
    transform: translate(8%, -5%) rotate(-7deg) scale(0.9, 1.18);
  }
  62% {
    transform: translate(8%, -5%) rotate(7deg) scale(0.9, 1.18);
  }
  72% {
    transform: translate(8%, 4%) scale(1.14, 0.84);
  }
  86% {
    opacity: 1;
    transform: translate(30%, -45%) rotate(10deg);
  }
  100% {
    opacity: 0;
    transform: translate(70%, -20%) rotate(22deg);
  }
}
@keyframes spark {
  0%,
  6% {
    opacity: 0;
    transform: translateY(6px) scale(0.4);
  }
  14% {
    opacity: 1;
    transform: translateY(0) scale(1.3);
  }
  30% {
    opacity: 1;
    transform: scale(1);
  }
  42%,
  100% {
    opacity: 0;
  }
}
@keyframes breathe {
  50% {
    transform: var(--lie) scaleX(1.05);
  }
}
@keyframes zz {
  0%,
  100% {
    opacity: 0.25;
    translate: 0 0;
  }
  50% {
    opacity: 1;
    translate: 2px -5px;
  }
}
@keyframes appear {
  from {
    opacity: 0;
  }
}
</style>

<!-- Non scoped : la classe est posée sur <html> par le réglage « réduire les animations ». -->
<style>
html.reduce-motion .rest .cot * {
  animation: none !important;
}
html.reduce-motion .rest .cot .spark {
  display: none;
}
</style>
