<script setup lang="ts">
/**
 * Lance la cinématique finale dès que le boss est battu et que rien d'autre
 * n'est en cours. Elle n'est notée « vue » qu'à la fin : un rechargement la
 * rejoue depuis le début.
 */
const anomaly = useAnomalyStore()
const panel = useMainPanelStore()
const arena = useArenaStore()
const open = ref(false)

watch(
  () => anomaly.bossDefeated && !anomaly.finaleSeen && !arena.inBattle
    && !['arena', 'trainerBattle', 'miniGame'].includes(panel.current),
  (due) => {
    if (due)
      open.value = true
  },
  { immediate: true },
)

function done() {
  anomaly.finaleSeen = true
  open.value = false
}
</script>

<template>
  <FinaleCinematic v-if="open" @done="done" />
</template>
