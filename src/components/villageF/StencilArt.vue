<script setup lang="ts">
import type { TagCut } from '~/utils/villageF/tag/cuts'

/** La vignette d'un pochoir : sa forme, ses mots, ou le geste libre. */
defineProps<{ cut: TagCut, mini?: boolean }>()
</script>

<template>
  <svg v-if="cut.free" viewBox="0 0 100 100" class="art art--line" aria-hidden="true"><path d="M10 74C24 20 38 20 46 50S70 86 90 24" /></svg>
  <b v-else-if="cut.text" class="art__word" :style="cut.font ? { fontFamily: `'${cut.font}'` } : undefined">{{ mini && cut.text.join('').length > 5 ? 'Abc' : cut.text.join(' ') }}</b>
  <svg v-else-if="cut.strike || cut.insert" viewBox="0 0 100 100" class="art art--line" aria-hidden="true"><path d="M14 34H86M14 66H86M8 62L92 38" /></svg>
  <svg v-else viewBox="0 0 100 100" class="art" :class="{ 'art--line': cut.line }" aria-hidden="true"><path :d="cut.d" /></svg>
</template>

<style scoped>
.art {
  width: 100%;
  height: 100%;
  overflow: visible;
  fill: currentcolor;
  fill-rule: evenodd;
}
.art--line {
  fill: none;
  stroke: currentcolor;
  stroke-width: 9;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.art__word {
  max-width: 100%;
  font-size: 0.6875rem;
  line-height: 1.15;
  text-align: center;
  overflow-wrap: anywhere;
}
</style>
