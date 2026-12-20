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
function createOutro(_: string | undefined, exit: () => void): DialogNode[] {
  return [
    {
      id: 'outro',
      text: t('components.panel.Couch.outro'),
      responses: [
        {
          label: t('components.ui.Infos.ok'),
          type: 'valid',
          action: exit,
        },
      ],
    },
  ]
}
</script>

<template>
  <PanelPoiDialogFlow
    :title="t('components.panel.Couch.title')"
    :exit-text="t('components.panel.Couch.exit')"
    :character="caillou"
    :create-intro="createIntro"
    :create-outro="createOutro"
    :play-character-track="false"
    @exit="panel.showVillage()"
  >
    <CouchRoom />
  </PanelPoiDialogFlow>
</template>
