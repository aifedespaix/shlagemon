<script setup lang="ts">
import type { ActiveEffect } from '~/type/effect'

interface Props {
  effects?: readonly ActiveEffect[]
  disease?: boolean
  diseaseRemaining?: number
}

const props = withDefaults(defineProps<Props>(), {
  effects: () => [],
  disease: false,
  diseaseRemaining: 0,
})

const now = ref(Date.now())
// Le compte à rebours n'a de sens que s'il y a un badge à afficher : sinon on évite un timer inutile.
const hasBadges = computed(() => props.effects.length > 0 || props.disease)
const { pause, resume } = useIntervalFn(() => (now.value = Date.now()), 1000, { immediate: false })
watch(hasBadges, (active) => {
  if (active) {
    now.value = Date.now()
    resume()
  }
  else {
    pause()
  }
}, { immediate: true })
onUnmounted(pause)
</script>

<template>
  <div class="absolute left-0 top-2 z-150 flex flex-col gap-1">
    <BattleEffectBadge
      v-for="e in props.effects"
      :key="e.id"
      :effect="e"
      :now="now"
    />
    <BattleDiseaseBadge v-if="props.disease" :remaining="props.diseaseRemaining" />
  </div>
</template>
