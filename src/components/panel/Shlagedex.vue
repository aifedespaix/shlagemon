<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { multiExp as multiExpItem } from '~/data/items'

const { t } = useI18n()
const dex = useShlagedexStore()
const principalChange = usePrincipalChangeStore()
const multiExp = useMultiExpStore()
const multiExpModal = useMultiExpModalStore()
const { visible: labObjective } = useLabObjective()

const showDetail = ref(false)
const detailMon = ref<DexShlagemon | null>(dex.activeShlagemon)

/** Number of newly obtained Shlagémons not yet acknowledged. */
const newCount = computed(() => dex.newCount)

/** Open the detail modal for a given Shlagémon. */
function open(mon: DexShlagemon | null) {
  if (mon) {
    dex.markSeen(mon)
    detailMon.value = mon
    showDetail.value = true
  }
}
</script>

<template>
  <ShlagemonListGeneric
    show-checkbox
    external-controls
    :active-id="dex.activeShlagemon?.id"
    @select="open"
    @activate="principalChange.request"
  >
    <template #header-bottom>
      <LaboratoryObjectiveBar v-if="labObjective" />
    </template>
    <template #header-extra>
      <UiButton
        v-if="multiExp.unlocked"
        v-tooltip="t(multiExpItem.name)"
        :aria-label="`${t(multiExpItem.name)} (${multiExp.members.length}/${multiExp.slots})`"
        :class="{ 'saturate-0': !multiExp.members.length }"
        size="sm"
        variant="outline"
        type="primary"
        @click="multiExpModal.open()"
      >
        <span :class="[multiExpItem.icon, multiExpItem.iconClass]" />
        <MultiExpBadges corner />
      </UiButton>
      <CroaButton />
      <BeltButton />
    </template>
    <template #content-top>
      <ShlagemonFinishedBanner />
      <div v-if="newCount > 0" class="col-span-full mb-1">
        <UiInfo
          color="info"
          class="col-span-2 row-start-3"
          ok-button
          @ok="dex.markAllSeen"
        >
          {{ t('components.panel.Shlagedex.new', newCount) }}
        </UiInfo>
      </div>
    </template>
  </ShlagemonListGeneric>
  <UiModal
    v-model="showDetail"
    content-padding="none"
    size="2xl"
    fill
    :golden-border="(detailMon?.rarity ?? 0) >= 100"
    @close="showDetail = false"
  >
    <ShlagemonDetail
      :mon="detailMon"
      @release="showDetail = false"
      @active="showDetail = false"
    />
  </UiModal>
  <ShlagemonFinishedModal />
</template>
