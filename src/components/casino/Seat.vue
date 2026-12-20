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
  /** Pastille « D » du donneur. */
  dealer?: boolean
}>()
</script>

<template>
  <div class="seat" :class="{ 'seat-active': active, 'seat-dim': dim }">
    <div class="ring">
      <CharacterImage v-if="id" :id="id" :alt="name" class="object-cover object-top" />
      <span v-else class="i-mdi:account h-7 w-7 text-amber-200" aria-hidden="true" />
      <span v-if="dealer" class="dealer" aria-hidden="true">D</span>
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
  height: 2.6rem;
  width: 2.6rem;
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
@media (prefers-reduced-motion: no-preference) {
  .seat-active .ring {
    animation: seat-pulse 1.2s ease-in-out infinite;
  }
}
@keyframes seat-pulse {
  50% {
    box-shadow:
      0 0 0 5px #ffe27a33,
      0 0 22px 4px #ffd34dcc;
  }
}
.dealer {
  position: absolute;
  right: -0.3rem;
  bottom: -0.2rem;
  display: flex;
  height: 1rem;
  width: 1rem;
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
  font-size: 0.68rem;
  font-weight: 700;
  line-height: 1.1;
}
.tag {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.62rem;
  line-height: 1.1;
  color: #e6c86a;
}
</style>
