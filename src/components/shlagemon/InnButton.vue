<script setup lang="ts">
import { travelAction } from '~/utils/notificationActions'

/**
 * Raccourci « Aller à l'auberge » d'un Shlagémon épuisé : voyage jusqu'au village
 * de l'auberge (même trajet que les flèches de zone). Bouton à libellé court sous
 * la barre de fatigue ; désactivé, avec la raison en infobulle, quand le voyage
 * est impossible (combat de dresseur ou d'arène, carte verrouillée, trajet en cours).
 */
const { t } = useI18n()
const shortcut = useKingShortcutStore()
const target = computed(() => travelAction('restHome'))
const blocked = computed(() => shortcut.blocked)
const tip = computed(() => blocked.value
  ? t('components.shlagemon.InnButton.blocked')
  : t('components.shlagemon.InnButton.tip'))

function go() {
  const t0 = target.value
  if (t0?.kind === 'travel')
    shortcut.goTo(t0.zoneId)
}
</script>

<template>
  <span v-if="target" v-tooltip="tip" class="inline-flex self-start">
    <UiButton size="xs" variant="outline" :disabled="blocked" data-testid="inn-button" @click="go">
      <span class="i-mdi:bed-king-outline mr-1 h-4 w-4" aria-hidden="true" />
      {{ t('components.shlagemon.InnButton.label') }}
    </UiButton>
  </span>
</template>
