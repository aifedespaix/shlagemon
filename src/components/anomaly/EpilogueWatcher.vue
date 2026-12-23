<script setup lang="ts">
/** Ouvre l'épilogue une fois, quand le boss est battu et que le combat est rangé. */
const anomaly = useAnomalyStore()
const quests = useQuestsStore()
const panel = useMainPanelStore()
const open = ref(false)

watch(
  () => anomaly.bossDefeated && !quests.epilogueSeen && panel.current !== 'trainerBattle',
  (due) => {
    if (!due)
      return
    quests.epilogueSeen = true
    open.value = true
  },
  { immediate: true },
)
</script>

<template>
  <AnomalyEpilogue v-model="open" />
</template>
