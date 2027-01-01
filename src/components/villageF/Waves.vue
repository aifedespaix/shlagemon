<script setup lang="ts">
/** Volet de vagues entre le Village F et le reste du jeu (voir `useVillageFWaves`). */
const { phase } = useVillageFWaves()
</script>

<template>
  <div v-if="phase !== 'idle'" class="waves" aria-hidden="true">
    <div class="waves__sea" :class="`waves__sea--${phase}`">
      <svg viewBox="0 0 400 24" preserveAspectRatio="none">
        <path d="M0 24V12q25-16 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0v12z" fill="#3f86ad" />
        <path d="M0 12q25-16 50 0t50 0 50 0 50 0 50 0 50 0 50 0 50 0" fill="none" stroke="#fff" stroke-width="4" vector-effect="non-scaling-stroke" />
      </svg>
      <div class="waves__deep" />
    </div>
  </div>
</template>

<style scoped>
.waves {
  position: relative;
  z-index: 12;
  overflow: hidden;
  border-radius: 0.25rem;
  pointer-events: none;
}
.waves__sea {
  position: absolute;
  inset: -1.5rem 0 0;
  display: flex;
  flex-direction: column;
}
.waves__sea svg {
  flex: none;
  width: 100%;
  height: 1.5rem;
}
.waves__deep {
  flex: 1;
  background: #3f86ad;
}
.waves__sea--cover {
  animation: waves-cover 0.22s cubic-bezier(0.3, 0, 0.4, 1) both;
}
.waves__sea--reveal {
  animation: waves-reveal 0.22s cubic-bezier(0.4, 0, 0.8, 0.6) both;
}
@keyframes waves-cover {
  from {
    transform: translateY(105%);
  }
}
@keyframes waves-reveal {
  to {
    transform: translateY(105%);
  }
}
</style>
