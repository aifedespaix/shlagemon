<script setup lang="ts">
import { WORD_SECONDS } from '~/composables/useAnomalyStage'

/** Phrase dont les mots claquent un par un (voir `tick` pour le son). */
const props = withDefaults(defineProps<{
  text: string
  /** Secondes entre deux mots. */
  gap?: number
}>(), { gap: WORD_SECONDS })
/** La ponctuation haute ne passe jamais seule à la ligne. */
const words = computed(() => props.text
  .replace(/ ([?!:;»])/g, '\u00A0$1')
  .replace(/« /g, '«\u00A0')
  .split(' '))
</script>

<template>
  <span :key="text" class="words">
    <span class="sr-only">{{ text }}</span>
    <template v-for="(word, i) in words" :key="i">
      <span class="word" aria-hidden="true" :style="{ animationDelay: `${i * gap}s` }">{{ word }}</span>{{ ' ' }}
    </template>
  </span>
</template>

<style scoped>
.word {
  display: inline-block;
  animation: word 0.24s cubic-bezier(0.2, 1.7, 0.4, 1) both;
}
@keyframes word {
  from {
    opacity: 0;
    transform: translateY(0.7em) scale(1.7) rotate(-7deg);
  }
}
</style>
