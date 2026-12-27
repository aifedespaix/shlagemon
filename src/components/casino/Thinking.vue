<script setup lang="ts">
/**
 * L'adversaire réfléchit : son nom, trois points qui sautent et une jauge qui se
 * remplit jusqu'à son coup, pour qu'on voie que la table n'est pas bloquée.
 * Toucher passe l'attente.
 */
defineProps<{
  who: string
  /** Temps avant son coup, en millisecondes. */
  ms: number
  /** Une seule ligne, sans cadre (tarot, où la main prend la place). */
  compact?: boolean
}>()
const emit = defineEmits<{ (e: 'skip'): void }>()
const { t } = useI18n()
/** En dessous, il n'y a rien à passer. */
const SKIPPABLE_MS = 1200
</script>

<template>
  <button type="button" class="thinking" :class="{ compact }" @click="emit('skip')">
    <span class="line">
      <span class="min-w-0 truncate" role="status">{{ t('components.casino.Thinking.who', { who }) }}</span>
      <span class="dots" aria-hidden="true"><i /><i /><i /></span>
      <span v-if="ms > SKIPPABLE_MS" class="skip">
        <span class="i-mdi:skip-next h-4 w-4" aria-hidden="true" />
        {{ t('components.casino.Thinking.skip') }}
      </span>
    </span>
    <span class="track" aria-hidden="true">
      <span class="fill" :style="{ '--ms': `${ms}ms` }" />
    </span>
  </button>
</template>

<style scoped>
.thinking {
  display: flex;
  width: 100%;
  min-height: 3rem;
  flex-direction: column;
  justify-content: center;
  gap: 0.35rem;
  border: 1px solid #ffe27a66;
  border-radius: 0.75rem;
  background: #0b4a31;
  padding: 0.4rem 0.7rem;
  color: #fff;
  font-size: 0.85rem;
  font-weight: 700;
}
.thinking.compact {
  min-height: 1.9rem;
  gap: 0.15rem;
  border: 0;
  background: transparent;
  padding: 0;
  font-size: 0.75rem;
}
.line {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  color: #ffe27a;
}
.skip {
  display: flex;
  margin-left: auto;
  flex-shrink: 0;
  align-items: center;
  gap: 0.15rem;
  font-size: 0.7rem;
  font-weight: 600;
  color: #d1fae5;
}
.dots {
  display: inline-flex;
  flex-shrink: 0;
  gap: 3px;
}
.dots i {
  height: 5px;
  width: 5px;
  border-radius: 9999px;
  background: currentcolor;
  animation: bounce 0.9s ease-in-out infinite;
}
.dots i:nth-child(2) {
  animation-delay: 0.15s;
}
.dots i:nth-child(3) {
  animation-delay: 0.3s;
}
.track {
  display: block;
  height: 4px;
  overflow: hidden;
  border-radius: 9999px;
  background: #ffffff26;
}
.fill {
  display: block;
  height: 100%;
  background: #ffe27a;
  transform-origin: left;
  /* La jauge dit le temps qui reste : elle garde sa durée même sans animations, par paliers. */
  animation: fill var(--ms) linear forwards !important;
  animation-duration: var(--ms) !important;
}
:global(html.reduce-motion .thinking .fill) {
  animation-duration: var(--ms) !important;
  animation-timing-function: steps(5, end) !important;
}
@keyframes fill {
  from {
    transform: scaleX(0);
  }
}
@keyframes bounce {
  40% {
    transform: translateY(-4px);
  }
}
</style>
