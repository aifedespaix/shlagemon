<script setup lang="ts">
import { speechTimes } from '~/utils/anomalySpeech'

/**
 * Phrase dite lettre par lettre : chaque lettre saute en place au moment exact
 * de son bruit (voir `speak`, à appeler avec le même texte et la même durée).
 */
const props = withDefaults(defineProps<{
  text: string
  seconds: number
  /** `talk` rebondit, `murmur` sort de l'ombre et tremble. */
  mood?: 'talk' | 'murmur'
}>(), { mood: 'talk' })

/** Lettres groupées par mot, pour ne jamais couper un mot en fin de ligne. */
const words = computed(() => {
  const times = speechTimes(props.text, props.seconds)
  const out: Array<Array<{ char: string, delay: number }>> = [[]]
  ;[...props.text].forEach((char, i, all) => {
    if (char === ' ' && !/[?!:;]/.test(all[i + 1] ?? '')) {
      out.push([])
    }
    else {
      out.at(-1)!.push({
        char: char === ' '
          ? '\u00A0'
          : char,
        delay: times[i],
      })
    }
  })
  return out
})
</script>

<template>
  <span class="sr-only">{{ text }}</span>
  <span :key="text" :class="mood" aria-hidden="true">
    <template v-for="(word, w) in words" :key="w">
      <span class="word"><span v-for="(l, i) in word" :key="i" class="letter" :style="{ '--d': `${l.delay}s` }">{{ l.char }}</span></span>{{ ' ' }}
    </template>
  </span>
</template>

<style scoped>
.word {
  display: inline-block;
  white-space: nowrap;
}
.letter {
  display: inline-block;
}
.talk .letter {
  animation: hop-in 0.22s var(--d) cubic-bezier(0.2, 1.9, 0.4, 1) both;
}
.murmur .letter {
  animation:
    seep 0.7s var(--d) ease-out both,
    shiver 0.16s var(--d) steps(2) infinite alternate;
}
@keyframes hop-in {
  from {
    opacity: 0;
    transform: translateY(-0.6em) scale(1.6);
  }
}
@keyframes seep {
  from {
    opacity: 0;
    transform: scale(1.5);
  }
}
@keyframes shiver {
  from {
    translate: -0.02em 0.02em;
  }
  to {
    translate: 0.03em -0.03em;
  }
}
</style>
