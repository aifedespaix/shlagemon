<script setup lang="ts">
/** L'adversaire réfléchit : son nom et trois points qui sautent. */
defineProps<{
  who: string
  /** Une seule ligne, sans cadre (tarot, où la main prend la place). */
  compact?: boolean
}>()
const { t } = useI18n()
</script>

<template>
  <div class="thinking" :class="{ compact }">
    <span class="line">
      <span class="min-w-0 truncate" role="status">{{ t('components.casino.Thinking.who', { who }) }}</span>
      <span class="dots" aria-hidden="true"><i /><i /><i /></span>
    </span>
  </div>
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
@keyframes bounce {
  40% {
    transform: translateY(-4px);
  }
}
</style>
