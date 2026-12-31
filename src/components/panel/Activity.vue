<script setup lang="ts">
import type { ActivityContent } from '~/type/layout'
import ArenaPanel from './Arena.vue'
import BarPanel from './Bar.vue'
import BreedingPanel from './Breeding.vue'
import CasinoPanel from './Casino.vue'
import CouchPanel from './Couch.vue'
import DialogPanel from './Dialog.vue'
import DojoPanel from './Dojo.vue'
import EmmosucePanel from './Emmosuce.vue'
import FactoryPanel from './Factory.vue'
import MiniGamePanel from './MiniGame.vue'
import NightclubPanel from './Nightclub.vue'
import PalombierePanel from './Palombiere.vue'
import PoulaillerPanel from './Poulailler.vue'
import RestHomePanel from './RestHome.vue'
import ShopPanel from './Shop.vue'
import VillageFPanel from './VillageF.vue'
import WorkbenchPanel from './Workbench.vue'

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
  casino: CasinoPanel,
  emmosuce: EmmosucePanel,
  restHome: RestHomePanel,
  couch: CouchPanel,
  palombiere: PalombierePanel,
  nightclub: NightclubPanel,
  workbench: WorkbenchPanel,
  villageF: VillageFPanel,
  dialog: DialogPanel,
} as const satisfies Record<ActivityContent, unknown>

const currentComponent = computed(() => components[props.kind])

/**
 * Filet de sécurité : une erreur dans un panneau d'activité ne doit jamais laisser un écran
 * vide (gris) sans issue. On affiche un message et un retour, et on s'en tient là.
 */
const { t } = useI18n()
const panel = useMainPanelStore()
const crashed = ref(false)
watch(() => props.kind, () => {
  crashed.value = false
})
onErrorCaptured((err) => {
  console.error('[Activity] panel crashed', props.kind, err)
  crashed.value = true
  return false
})
function leave() {
  crashed.value = false
  panel.reset()
}
</script>

<template>
  <div v-if="crashed" class="h-full min-h-0 w-full flex flex-col items-center justify-center gap-3 p-6 text-center" role="alert">
    <b class="text-lg">{{ t('components.panel.Activity.crashTitle') }}</b>
    <p class="m-0 max-w-sm text-sm text-gray-600 dark:text-gray-300">
      {{ t('components.panel.Activity.crashText') }}
    </p>
    <UiButton size="lg" @click="leave">
      {{ t('components.panel.Activity.crashBack') }}
    </UiButton>
  </div>
  <component :is="currentComponent" v-else v-bind="$attrs" />
</template>
