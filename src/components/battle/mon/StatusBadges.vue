<script setup lang="ts">
interface Props {
  disease?: boolean
  diseaseRemaining?: number
}

withDefaults(defineProps<Props>(), {
  disease: false,
  diseaseRemaining: 0,
})
</script>

<template>
  <div class="absolute left-0 top-2 z-150 flex flex-col gap-1">
    <BattleDiseaseBadge v-if="disease" :remaining="diseaseRemaining" />
  </div>
</template>
