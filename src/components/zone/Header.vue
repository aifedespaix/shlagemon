<script setup lang="ts">
defineProps<{ /** Village objectives, shown in the zone button. */ progress?: { done: number, total: number } }>()

/**
 * Zone header of the desktop scenes (fight and village): one glass rail with
 * the zone stepper at the exact same place, whatever the scene. The merged
 * map / zone button carries the village progress. Leaving a village is done
 * from the bottom of the village, not from here. On mobile the same stepper
 * lives in the bottom bar.
 */
</script>

<template>
  <div class="scene zone-header">
    <ZoneStepper class="zh-center" :progress="progress" />
  </div>
</template>

<style scoped>
.zone-header {
  display: flex;
  align-items: center;
  height: 40px;
  flex: none;
  margin: 6px 6px 0;
  padding: 0 6px;
  border-radius: 12px;
  background: var(--sc-glass);
  backdrop-filter: blur(8px);
  box-shadow: var(--sc-shadow);
  color: var(--sc-fg);
}
.zone-header .zh-center {
  font-size: 12px;
  line-height: 1.15;
}
</style>
