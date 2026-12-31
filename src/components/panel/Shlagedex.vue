<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { multiExp as multiExpItem } from '~/data/items'

const { t } = useI18n()
const dex = useShlagedexStore()
const principalChange = usePrincipalChangeStore()
const multiExp = useMultiExpStore()
const multiExpModal = useMultiExpModalStore()
const { visible: labObjective } = useLabObjective()
const featureLock = useFeatureLockStore()
const multiMode = computed(() => multiExp.unlocked && multiExpModal.isVisible)
const sheetTitle = computed(() => t(multiExpModal.sheet === 'swap'
  ? 'components.multiExp.Swap.title'
  : 'components.multiExp.Settings.title'))
const sheetOpen = computed({
  get: () => multiMode.value && multiExpModal.sheet !== null,
  set: (open: boolean) => {
    if (!open)
      multiExpModal.closeSheet()
  },
})
const showDetail = ref(false)
const detailMon = ref<DexShlagemon | null>(dex.activeShlagemon)

/** Number of newly obtained Shlagémons not yet acknowledged. */
const newCount = computed(() => dex.newCount)

watch(() => multiExpModal.opened, () => {
  showDetail.value = false
})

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
  <div class="relative h-full min-h-0 min-w-0 w-full flex flex-1 flex-col">
    <ShlagemonListGeneric
      class="min-h-0 flex-1"
      show-checkbox
      external-controls
      :multi-exp-mode="multiMode"
      :active-id="dex.activeShlagemon?.id"
      @select="open"
      @activate="principalChange.request"
    >
      <template #header-bottom>
        <Transition name="multi-bar">
          <div v-if="multiMode" class="multi-bar-wrap">
            <MultiExpBar class="min-h-0" />
          </div>
        </Transition>
        <LaboratoryObjectiveBar v-if="labObjective && !multiMode" />
      </template>
      <template #header-extra>
        <UiButton
          v-if="multiExp.unlocked && !featureLock.isShlagedexLocked"
          v-tooltip="t(multiExpItem.name)"
          :aria-label="multiExp.paused ? t('components.multiExp.Bar.off') : `${t(multiExpItem.name)} (${multiExp.members.length}/${multiExp.slots})`"
          :aria-pressed="multiMode"
          :data-state="multiMode ? undefined : multiExp.members.length && !multiExp.paused ? 'on' : 'off'"
          size="sm"
          :variant="multiMode ? 'solid' : 'outline'"
          type="primary"
          @click="multiExpModal.toggle()"
        >
          <span :class="[multiExpItem.icon, multiMode ? '' : multiExpItem.iconClass, !multiMode && multiExp.paused ? 'grayscale opacity-60' : '']" />
          <span v-if="multiMode" class="text-sm font-bold">{{ t('components.panel.Shlagedex.done') }}</span>
          <span v-else-if="multiExp.paused" class="ui-corner-badge ui-corner-badge--br bg-slate-600 text-white" aria-hidden="true">
            <span class="i-carbon:pause-filled" />
          </span>
          <MultiExpBadges v-else corner />
        </UiButton>
        <template v-if="!multiMode && !featureLock.isShlagedexLocked">
          <CroaButton />
          <BeltButton />
        </template>
      </template>
      <template #content-top>
        <ShlagemonFinishedBanner v-if="!multiMode && !featureLock.isShlagedexLocked" />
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
    <MultiExpSheet v-model="sheetOpen" :title="sheetTitle">
      <MultiExpSwap v-if="multiExpModal.sheet === 'swap'" />
      <MultiExpSettings v-else />
    </MultiExpSheet>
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
  </div>
</template>

<style scoped>
.multi-bar-wrap {
  display: grid;
  /* Sans colonne bornée, la barre élargit tout le Shlagédex à sa place la plus longue. */
  grid-template-columns: minmax(0, 1fr);
  width: 100%;
  grid-template-rows: 1fr;
}
.multi-bar-enter-active,
.multi-bar-leave-active {
  transition:
    grid-template-rows 0.24s cubic-bezier(0.2, 0.8, 0.2, 1),
    opacity 0.2s ease;
  overflow: hidden;
}
.multi-bar-enter-from,
.multi-bar-leave-to {
  grid-template-rows: 0fr;
  opacity: 0;
}
:global(html.reduce-motion .multi-bar-wrap) {
  transition: none;
}
</style>
