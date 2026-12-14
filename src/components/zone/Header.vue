<script setup lang="ts">
/**
 * Zone header of the desktop scenes (fight and village): one glass rail with
 * the zone stepper at the exact same place, whatever the scene. The merged
 * map / zone button stays here while the map is open (lit, with a cross). The village button is
 * a lit square inside a village and walks back out. On mobile the same stepper
 * lives in the bottom bar.
 */
</script>

<template>
  <div class="scene zone-header">
    <ZoneStepper class="zh-center" />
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
