<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

interface Props {
  /** Porteur : ses mélanges actifs s'affichent sous les états. */
  mon?: DexShlagemon | null
  disease?: boolean
  diseaseRemaining?: number
}

withDefaults(defineProps<Props>(), {
  mon: null,
  disease: false,
  diseaseRemaining: 0,
})
</script>

<template>
  <div class="absolute left-0 top-2 z-150 flex flex-col gap-1">
    <BattleDiseaseBadge v-if="disease" :remaining="diseaseRemaining" />
    <ComboBadge v-if="mon" :mon="mon" />
  </div>
</template>
