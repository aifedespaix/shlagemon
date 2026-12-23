<script setup lang="ts">
import atlas from '~/data/anomalyAtlas.json'

/** Vignette d'un Shlagémon tirée de la planche unique (scripts/anomaly-atlas). */
const props = defineProps<{ id: string }>()

const index = computed(() => atlas.ids.indexOf(props.id))
const position = computed(() => {
  const x = index.value % atlas.columns
  const y = Math.floor(index.value / atlas.columns)
  return `${x / (atlas.columns - 1) * 100}% ${y / (atlas.rows - 1) * 100}%`
})
</script>

<template>
  <ShlagemonImage v-if="index < 0" :id="id" />
  <i
    v-else
    class="mini"
    :style="{ backgroundPosition: position, backgroundSize: `${atlas.columns * 100}% ${atlas.rows * 100}%` }"
  />
</template>

<style scoped>
.mini {
  display: block;
  width: 100%;
  height: 100%;
  background-image: url('/anomaly/atlas.webp');
  background-repeat: no-repeat;
}
</style>
