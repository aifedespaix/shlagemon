<script setup lang="ts">
/**
 * Gabarit commun à toutes les scènes : un bandeau en haut, la scène au milieu,
 * la réplique toujours au même endroit, puis le geste du joueur en bas, sous le
 * pouce. Les hauteurs sont réservées : rien ne pousse rien.
 */
defineProps<{ speaker?: string }>()
</script>

<template>
  <div class="anomaly-scene frame">
    <slot name="backdrop" />
    <div class="top">
      <slot name="top" />
    </div>
    <div class="middle">
      <slot />
    </div>
    <div class="caption" aria-live="polite">
      <div v-if="$slots.caption" class="bubble">
        <b v-if="speaker" class="who">{{ speaker }}</b>
        <p>
          <slot name="caption" />
        </p>
      </div>
    </div>
    <div class="action">
      <slot name="action" />
    </div>
  </div>
</template>

<style scoped>
.frame {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: 13cqh minmax(0, 1fr) 24cqh 14cqh;
  gap: 1cqh;
  align-items: stretch;
  justify-items: center;
  padding: max(8px, env(safe-area-inset-top)) 12px max(8px, env(safe-area-inset-bottom));
}
.top {
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  /* La place du bouton « passer », en haut à droite. */
  width: calc(100% - 108px);
  min-height: 0;
}
.middle {
  position: relative;
  width: min(100%, 900px);
  min-height: 0;
}
.caption {
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  width: min(100%, 720px);
  min-height: 0;
}
.bubble {
  position: relative;
  width: 100%;
  padding: 16px 16px 12px;
  border: 3px solid #000;
  border-radius: 16px;
  background: #fbf9f4;
  color: #141218;
  box-shadow: 5px 5px 0 #000;
  font-weight: 700;
  font-size: clamp(16px, 4.2cqmin, 30px);
  line-height: 1.3;
  text-wrap: balance;
}
.who {
  position: absolute;
  left: 14px;
  top: -0.9em;
  padding: 2px 10px;
  border-radius: 6px;
  background: #000;
  color: var(--yellow);
  font-family: var(--poster);
  font-weight: 400;
  font-size: 0.82em;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.action {
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-height: 0;
}
</style>
