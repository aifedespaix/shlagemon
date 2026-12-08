<script setup lang="ts">
import type { ActivityContent } from '~/type/layout'
import ArenaPanel from './Arena.vue'
import BarPanel from './Bar.vue'
import BreedingPanel from './Breeding.vue'
import DialogPanel from './Dialog.vue'
import DojoPanel from './Dojo.vue'
import FactoryPanel from './Factory.vue'
import MiniGamePanel from './MiniGame.vue'
import PoulaillerPanel from './Poulailler.vue'
import ShopPanel from './Shop.vue'

defineOptions({ inheritAttrs: false })

/** Rich interface laid over the scene: shop, arena, dojo, story dialogs… */
const props = defineProps<{
  /** Activity to render. */
  kind: ActivityContent
}>()

const components = {
  shop: ShopPanel,
  miniGame: MiniGamePanel,
  arena: ArenaPanel,
  poulailler: PoulaillerPanel,
  dojo: DojoPanel,
  breeding: BreedingPanel,
  bar: BarPanel,
  factory: FactoryPanel,
  dialog: DialogPanel,
} as const satisfies Record<ActivityContent, unknown>

const currentComponent = computed(() => components[props.kind])
</script>

<template>
  <component :is="currentComponent" v-bind="$attrs" />
</template>
