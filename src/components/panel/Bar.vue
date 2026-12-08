<script setup lang="ts">
import type { VillageZoneId } from '~/type/zone'
import { barNames, hasBar } from '~/data/bar/bars'

/**
 * Village cybercafé: the player sits at the computer and reads the chats,
 * the mails and the counter's group. Drinks are ordered from the group.
 */
const panel = useMainPanelStore()
const zone = useZoneStore()
const { t } = useI18n()

const villageId = computed(() => zone.current.id as VillageZoneId)
const title = computed(() => hasBar(villageId.value)
  ? t('components.panel.Bar.named', {
      name: t(barNames[villageId.value]),
    })
  : t('components.panel.Bar.title'))

function onExit() {
  panel.showVillage()
}
</script>

<template>
  <LayoutTitledPanel
    :title="title"
    :exit-text="t('components.panel.Bar.exit')"
    @exit="onExit"
  >
    <div class="min-h-0 flex flex-1 flex-col p-1" md="p-2">
      <PcScreen :key="villageId" :village-id="villageId" class="flex-1" @logged-out="onExit" />
    </div>
  </LayoutTitledPanel>
</template>
