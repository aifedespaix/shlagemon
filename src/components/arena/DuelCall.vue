<script setup lang="ts">
/**
 * Annonce d'un duel d'arène : une bande traverse la scène avec le numéro du duel
 * et les deux adversaires, puis s'efface. Elle ne bloque rien.
 */
const arena = useArenaStore()
const audio = useAudioStore()
const { t } = useI18n()

const total = computed(() => arena.enemyTeam.length)
const last = computed(() => arena.currentIndex >= total.value - 1)
const ally = computed(() => arena.team[arena.currentIndex])
const foe = computed(() => arena.enemyTeam[arena.currentIndex])

onMounted(() => audio.playSynthSfx('duelCall'))
</script>

<template>
  <!-- La bande glisse hors de la scène et y reste garée : le cadre la rogne, sinon l'arène défile en largeur. -->
  <div v-if="ally && foe" class="frame">
    <div class="call" role="status">
      <strong>{{ last ? t('components.arena.DuelCall.last') : t('components.arena.DuelCall.duel', { n: arena.currentIndex + 1, total }) }}</strong>
      <span class="names">
        <span class="ally">{{ t(ally.base.name) }}</span>
        <small>{{ t('components.arena.DuelCall.versus') }}</small>
        <span class="foe">{{ t(foe.base.name) }}</span>
      </span>
    </div>
  </div>
</template>

<style scoped>
.frame {
  position: absolute;
  inset: 0;
  z-index: 40;
  overflow: clip;
  pointer-events: none;
}
.call {
  position: absolute;
  top: 46%;
  inset-inline: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 12px;
  background: rgb(15 23 42 / 0.88);
  color: #fff;
  text-align: center;
  animation: call 1.4s ease both;
}
strong {
  font-size: 20px;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.names {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: baseline;
  gap: 0 8px;
  font-weight: 700;
}
.ally {
  color: #93c5fd;
}
.foe {
  color: #fca5a5;
}
small {
  opacity: 0.7;
}
@keyframes call {
  0% {
    opacity: 0;
    transform: translateX(-100%);
  }
  16% {
    opacity: 1;
    transform: translateX(0);
  }
  82% {
    opacity: 1;
    transform: translateX(0);
  }
  100% {
    opacity: 0;
    transform: translateX(100%);
  }
}
/* Mouvement réduit : la bande reste lisible le même temps, sans glisser. */
html.reduce-motion .call {
  animation: call-still 1.4s steps(1) both !important;
}
@keyframes call-still {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
</style>
