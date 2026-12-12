<script setup lang="ts">
/**
 * Zone header of the desktop scenes (fight and village): one glass rail with
 * the zone stepper at the exact same place, whatever the scene. Only the two
 * sides change: the zone dex and victories in a fight, the way back and the
 * progress in a village. On mobile the same stepper lives in the bottom bar.
 */
</script>

<template>
  <div class="scene zone-header">
    <div class="zh-left">
      <slot name="left" />
    </div>
    <ZoneStepper class="zh-center" />
    <div class="zh-right">
      <slot name="right" />
    </div>
  </div>
</template>

<style scoped>
.zone-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  height: 36px;
  flex: none;
  margin: 6px 6px 0;
  padding: 0 10px;
  border-radius: 12px;
  background: var(--sc-glass);
  backdrop-filter: blur(8px);
  box-shadow: var(--sc-shadow);
  color: var(--sc-fg);
}
.zh-left {
  display: flex;
  min-width: 0;
  justify-self: start;
  align-items: center;
}
.zh-right {
  display: flex;
  min-width: 0;
  justify-self: end;
  align-items: center;
}
.zone-header :deep(.zs-where) {
  flex: none;
  width: 11rem;
}
.zone-header .zh-center {
  width: auto;
  min-width: 0;
  font-size: 12px;
  line-height: 1.15;
}
</style>
