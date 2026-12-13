<script setup lang="ts">
/**
 * Short height animation for a tools area that unfolds under a toolbar.
 * Content stays in the DOM (inert when folded), no margin is left when closed.
 */
defineProps<{ open: boolean }>()
</script>

<template>
  <div class="ui-fold" :class="{ 'is-open': open }" :inert="!open">
    <div class="min-h-0 overflow-hidden">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.ui-fold {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.18s ease;
}

.ui-fold.is-open {
  grid-template-rows: 1fr;
}

@media (prefers-reduced-motion: reduce) {
  .ui-fold {
    transition: none;
  }
}
</style>
