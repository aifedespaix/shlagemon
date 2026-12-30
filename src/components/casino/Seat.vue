<script setup lang="ts">
/**
 * Un joueur à la table (tarot, poker) : portrait rond cerclé d'or, nom court, une ligne
 * d'état. Le tour de jeu fait pulser un halo ; un joueur éliminé ou couché s'assombrit.
 */
defineProps<{
  /** Identifiant du personnage (dossier de portrait) ; absent pour le joueur. */
  id?: string
  name: string
  /** Ligne d'état sous le nom (enchère, tapis, rôle…). */
  tag?: string
  /** Seconde ligne (tapis, mise…). */
  sub?: string
  active?: boolean
  dim?: boolean
  /** Bulle à trois points : ce joueur réfléchit. */
  thinking?: boolean
  /** Pastille « D » du donneur. */
  dealer?: boolean
  /** Vainqueur du pli ou de la main : halo doré animé. */
  winner?: boolean
  /** Texte flottant au-dessus du portrait (gain, points). */
  win?: string
  /** Camp vu du joueur (tarot) : même couleur, même équipe. */
  side?: 'ally' | 'foe'
}>()
</script>

<template>
  <div class="seat" :class="[{ 'seat-active': active, 'seat-dim': dim, 'seat-winner': winner }, side && `seat-${side}`]">
    <div class="ring">
      <CharacterImage v-if="id" :id="id" :alt="name" class="object-cover object-top" />
      <span v-else class="i-mdi:account h-7 w-7 text-amber-200" aria-hidden="true" />
      <span v-if="thinking" class="thought" aria-hidden="true"><i /><i /><i /></span>
      <span v-if="dealer" class="dealer" aria-hidden="true">D</span>
      <span v-if="win" class="win-pop">{{ win }}</span>
    </div>
    <span class="name">{{ name }}</span>
    <span class="tag">{{ tag || '\u00A0' }}</span>
    <span v-if="sub !== undefined" class="sub">{{ sub }}</span>
  </div>
</template>

<style scoped>
.seat {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  transition: opacity 0.2s;
}
.seat-dim {
  opacity: 0.45;
}
.ring {
  position: relative;
  display: flex;
  height: var(--ring, 3.8rem);
  width: var(--ring, 3.8rem);
  align-items: center;
  justify-content: center;
  overflow: visible;
  border: 2px solid #d4a017;
  border-radius: 9999px;
  background: #0b4a31;
}
.ring :deep(img),
.ring :deep(picture) {
  border-radius: 9999px;
}
.seat-active .ring {
  border-color: #ffe27a;
  box-shadow:
    0 0 0 3px #ffe27a66,
    0 0 14px 2px #ffd34d99;
}
.seat-active .ring {
  animation: seat-pulse 1.2s ease-in-out infinite;
}
@keyframes seat-pulse {
  50% {
    box-shadow:
      0 0 0 5px #ffe27a33,
      0 0 22px 4px #ffd34dcc;
  }
}
.thought {
  position: absolute;
  top: -0.45rem;
  right: -0.8rem;
  z-index: 2;
  display: flex;
  gap: 2px;
  border-radius: 9999px;
  background: #fff;
  padding: 0.3rem 0.35rem;
}
.thought i {
  height: 4px;
  width: 4px;
  border-radius: 9999px;
  background: #0b4a31;
  animation: thought 0.9s ease-in-out infinite;
}
.thought i:nth-child(2) {
  animation-delay: 0.15s;
}
.thought i:nth-child(3) {
  animation-delay: 0.3s;
}
@keyframes thought {
  40% {
    transform: translateY(-3px);
  }
}
.dealer {
  position: absolute;
  right: -0.3rem;
  bottom: -0.2rem;
  display: flex;
  height: 1.2rem;
  width: 1.2rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  background: #fff;
  color: #0b4a31;
  font-size: 0.6rem;
  font-weight: 800;
}
.sub {
  font-size: 0.62rem;
  font-weight: 700;
  line-height: 1.1;
  color: #fff;
}
.name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.78rem;
  font-weight: 800;
  line-height: 1.15;
}
.tag {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.7rem;
  line-height: 1.1;
  color: #e6c86a;
}
.seat-winner .ring {
  border-color: #fff3a0;
  box-shadow:
    0 0 0 4px #ffe27acc,
    0 0 22px 6px #ffd34d;
}
.seat-winner {
  opacity: 1;
}
.win-pop {
  position: absolute;
  top: -0.9rem;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  border-radius: 9999px;
  background: #ffe27a;
  padding: 0 0.45rem;
  font-size: 0.8rem;
  font-weight: 900;
  color: #2b2100;
  z-index: 2;
}
.seat-winner .ring {
  animation: winner-pop 0.7s ease-out;
}
.win-pop {
  animation: win-rise 1.4s ease-out;
}
@keyframes winner-pop {
  0% {
    transform: scale(1);
  }
  35% {
    transform: scale(1.22);
  }
  100% {
    transform: scale(1);
  }
}
@keyframes win-rise {
  from {
    transform: translate(-50%, 0.8rem);
    opacity: 0;
  }
  25% {
    opacity: 1;
  }
}
.seat-ally .ring,
.seat-foe .ring {
  border-width: 3px;
  border-color: var(--side);
}
.seat-ally {
  --side: #7ab8ff;
}
.seat-foe {
  --side: #ff8a8a;
}
.seat-ally .name,
.seat-foe .name {
  border-radius: 9999px;
  background: var(--side);
  padding: 0 0.4rem;
  color: #101418;
}
</style>
