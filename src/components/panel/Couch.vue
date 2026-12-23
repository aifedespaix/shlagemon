<script setup lang="ts">
import type { DialogNode } from '~/type/dialog'
import { caillou } from '~/data/characters/caillou'
import { COUCH_SEATS } from '~/utils/couch'

/**
 * « Chez Caillou » : un canapé devant une télé qui ne s'éteint jamais.
 * Le contenu (scène, places, ambiance sonore) vit dans `CouchRoom`, monté une
 * fois l'intro passée pour que le son ne démarre pas avant d'entrer.
 */
const panel = useMainPanelStore()
const { t } = useI18n()

function createIntro(next: () => void): DialogNode[] {
  return [
    {
      id: 'intro',
      text: t('components.panel.Couch.intro', { seats: COUCH_SEATS }),
      responses: [
        {
          label: t('components.panel.Couch.cta'),
          type: 'primary',
          action: next,
        },
      ],
    },
  ]
}
</script>

<template>
  <PanelPoiDialogFlow
    :title="t('components.panel.Couch.title')"
    :character="caillou"
    :create-intro="createIntro"
    :play-character-track="false"
    @exit="panel.showVillage()"
  >
    <CouchRoom />
  </PanelPoiDialogFlow>
</template>
