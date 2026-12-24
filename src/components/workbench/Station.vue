<script setup lang="ts">
/**
 * La disposition d'un atelier : machine, étagère, puis la barre d'action sous le
 * pouce. Sur un panneau large, l'étagère passe à droite de la machine.
 */
</script>

<template>
  <div class="station">
    <div class="scroll tiny-scrollbar">
      <div class="top">
        <slot name="machine" />
      </div>
      <div class="side">
        <slot name="shelf" />
      </div>
    </div>
    <div class="dock">
      <slot name="dock" />
    </div>
  </div>
</template>

<style scoped>
.station {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.375rem;
}
.scroll {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.375rem;
  overflow-y: auto;
}
.top {
  display: flex;
  flex: 1 0 auto;
  flex-direction: column;
  gap: 0.375rem;
}
.side {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 0.375rem;
}
.dock {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 0.25rem;
}
@container lab (min-width: 620px) {
  .station {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 0.8fr);
    grid-template-rows: minmax(0, 1fr) auto;
    column-gap: 0.75rem;
  }
  .scroll {
    display: contents;
  }
  .top {
    justify-content: center;
    grid-area: 1 / 1;
    min-height: 0;
    overflow-y: auto;
  }
  .side {
    grid-area: 1 / 2 / 3 / 3;
    min-height: 0;
    justify-content: center;
    overflow-y: auto;
  }
  .dock {
    grid-area: 2 / 1;
  }
}
</style>
