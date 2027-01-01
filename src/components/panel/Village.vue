<script setup lang="ts">
import type VillageMap from '../village/Map.vue'
import type { SavageZoneId, VillagePOI, VillageZone } from '~/type'
import { storeToRefs } from 'pinia'
import { getArenaByZoneId } from '~/data/arenas'
import ZoneActions from '../village/ZoneActions.vue'

const zone = useZoneStore()
const panel = useMainPanelStore()
const mini = useMiniGameStore()
const trainerBattle = useTrainerBattleStore()
const arena = useArenaStore()
const dialog = useDialogStore()
const player = usePlayerStore()
const interfaceStore = useInterfaceStore()
const { t } = useI18n()
const ui = useUIStore()
const { showVillagesOnMap } = storeToRefs(interfaceStore)
const { occupation } = useVillageOccupation()
/** Le fasciste qui parle, touché dans le bandeau ou sur la carte. */
const speaker = ref('')

const mapRef = ref<InstanceType<typeof VillageMap> | null>(null)
const activePoiId = ref<string | null>(null)
const pois = computed(() => Object.values((zone.current as VillageZone).pois))
const currentIndex = computed(() => pois.value.findIndex(p => p.id === activePoiId.value))

const prevDisabled = computed(() => currentIndex.value <= 0)
const nextDisabled = computed(() =>
  currentIndex.value !== -1 && currentIndex.value >= pois.value.length - 1,
)

function goPrev() {
  if (prevDisabled.value)
    return
  activePoiId.value = pois.value[currentIndex.value - 1].id
}

function goNext() {
  if (currentIndex.value === -1) {
    if (pois.value.length)
      activePoiId.value = pois.value[0].id
    return
  }
  if (nextDisabled.value)
    return
  activePoiId.value = pois.value[currentIndex.value + 1].id
}

watch(() => zone.current.id, () => {
  activePoiId.value = null
  speaker.value = ''
})

const hasKing = computed(() =>
  zone.current.type === 'sauvage'
    ? zone.current.hasKing !== false
    : !!(zone.current as VillageZone).pois.king,
)
const currentKing = computed(() =>
  hasKing.value
    ? zone.getKing(zone.current.id as SavageZoneId)
    : undefined,
)
const currentArenaData = computed(() =>
  zone.current.type === 'village'
    ? getArenaByZoneId(zone.current.id)
    : undefined,
)

function onPoi(poi: VillagePOI) {
  if (arena.inBattle)
    return
  activePoiId.value = poi.id
  switch (poi.type) {
    case 'shop':
      panel.showShop()
      break
    case 'minigame':
      if (poi.miniGame)
        mini.select(poi.miniGame)
      panel.showMiniGame()
      break
    case 'arena': {
      const data = currentArenaData.value
      if (!data)
        return
      const required = data.requiredBadgeId
      if (required && !player.hasBadge(required))
        return
      arena.open(data, zone.current.id)
      dialog.resetArenaDialogs()
      panel.showArena()
      break
    }
    case 'poulailler':
      panel.showPoulailler()
      break
    case 'breeding':
      panel.showBreeding()
      break
    case 'laboratory':
      panel.showLaboratory()
      break
    case 'bar':
      panel.showBar()
      break
    case 'dojo':
      panel.showDojo()
      break
    case 'factory':
      panel.showFactory()
      break
    case 'casino':
      panel.showCasino()
      break
    case 'emmosuce':
      panel.showEmmosuce()
      break
    case 'restHome':
      panel.showRestHome()
      break
    case 'workbench':
      panel.showWorkbench()
      break
    case 'couch':
      panel.showCouch()
      break
    case 'palombiere':
      panel.showPalombiere()
      break
    case 'nightclub':
      panel.showNightclub()
      break
    case 'king': {
      const trainer = currentKing.value
      if (!trainer)
        return
      trainerBattle.setQueue([trainer])
      panel.showTrainerBattle()
      break
    }
    default:
      panel.showTrainerBattle()
  }
}

/** Wild zone the village is attached to: where « Retour » leads. */
const attachedZone = computed(() => zone.zones.find(z => z.id === (zone.current as VillageZone).attachedTo))

/** Leaving a village drops the player into its adjacent wild zone, in combat, without opening the map. */
function leaveVillage() {
  if (zone.current.attachedTo)
    zone.setZone(zone.current.attachedTo)
  panel.showBattle()
}
</script>

<template>
  <LayoutTitledPanel
    title=""
    :exit-text="attachedZone ? t('components.panel.Village.backTo', { zone: t(attachedZone.name) }) : t('components.panel.Village.exit')"
    :exit-label="t('components.panel.Village.leave')"
    :show-exit="ui.isMobile"
    @exit="leaveVillage"
  >
    <!-- Desktop: same header as the fight. Mobile: the zone bar at the bottom, like in the fight. -->
    <ZoneHeader v-if="!ui.isMobile" />
    <QuestTracker />
    <VillageOccupationBanner v-if="occupation" v-model:speaker="speaker" :occupation="occupation" />
    <div
      v-if="showVillagesOnMap"
      class="relative w-full flex-1 overflow-hidden"
    >
      <MapArrowButton direction="prev" :disabled="prevDisabled" @click="goPrev" />
      <MapArrowButton direction="next" :disabled="nextDisabled" @click="goNext" />
      <VillageMap
        ref="mapRef"
        :village="zone.current as VillageZone"
        :active-poi-id="activePoiId"
        class="w-full flex-1"
        :occupation="occupation"
        @select="onPoi"
        @thug="speaker = $event"
      />
    </div>
    <div v-else class="tiny-scrollbar min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
      <ZoneActions />
    </div>
    <!-- Desktop: the way out of the village sits at the bottom, away from the zone bar. -->
    <div v-if="!ui.isMobile" class="flex flex-none justify-center pb-1">
      <UiButton
        variant="tonal"
        tone="neutral"
        size="sm"
        native-type="button"
        :aria-label="attachedZone ? t('components.panel.Village.backTo', { zone: t(attachedZone.name) }) : t('components.panel.Village.exit')"
        @click="leaveVillage"
      >
        <div class="i-carbon:logout" aria-hidden="true" />
        <span>{{ t('components.panel.Village.leave') }}</span>
        <span v-if="attachedZone" class="max-w-48 truncate font-normal opacity-70">· {{ t(attachedZone.name) }}</span>
      </UiButton>
    </div>
  </LayoutTitledPanel>
</template>
