<script setup lang="ts">
import type { ScenePanel } from '~/type/layout'
import BattleMain from '../battle/Main.vue'
import BattleTrainer from '../battle/Trainer.vue'
import LaboratoryPanel from './Laboratory.vue'
import VillagePanel from './Village.vue'
import VillageFPanel from './VillageF.vue'

defineOptions({ inheritAttrs: false })

/** Game scene: the place the player is in, shown in the base layer. */
const props = defineProps<{
  /** Scene to render. */
  kind: ScenePanel
}>()

const components = {
  village: VillagePanel,
  battle: BattleMain,
  trainerBattle: BattleTrainer,
  laboratory: LaboratoryPanel,
  villageF: VillageFPanel,
} as const satisfies Record<ScenePanel, unknown>

const currentComponent = computed(() => components[props.kind])
</script>

<template>
  <component :is="currentComponent" v-bind="$attrs" />
</template>
