<script setup lang="ts">
import { CRAFT_HITS } from '~/composables/useCraftWork'

/** La barre de fabrication : elle se remplit pendant que le marteau tape. */
const props = defineProps<{ duration: number }>()
const { t } = useI18n()
const style = computed(() => ({ '--work': `${props.duration}ms`, '--hit': `${props.duration / CRAFT_HITS}ms` }))
</script>

<template>
  <div class="work" role="progressbar" :aria-label="t('components.workbench.Progress.label')" :style="style">
    <span class="i-game-icons:claw-hammer hammer" aria-hidden="true" />
    <span class="track"><i /></span>
  </div>
</template>

<style scoped>
.work {
  display: flex;
  min-height: 3rem;
  align-items: center;
  gap: 0.75rem;
  border-radius: 0.75rem;
  background: #15282b;
  padding: 0 0.9rem;
}
.hammer {
  flex: none;
  font-size: 1.6rem;
  transform-origin: 80% 80%;
  animation: hit var(--hit) ease-in infinite;
}
.track {
  height: 0.75rem;
  flex: 1;
  overflow: hidden;
  border-radius: 99px;
  background: rgb(255 255 255 / 0.12);
}
.track i {
  display: block;
  height: 100%;
  background: var(--mint, #7cf2c8);
  transform-origin: left;
  animation: fill var(--work) linear forwards;
}
@keyframes fill {
  from {
    transform: scaleX(0);
  }
}
@keyframes hit {
  0% {
    transform: rotate(0);
  }
  70% {
    transform: rotate(40deg);
  }
  100% {
    transform: rotate(-12deg);
  }
}
</style>
