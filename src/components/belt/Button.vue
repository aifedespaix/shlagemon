<script setup lang="ts">
import { captureBelt } from '~/data/items/wearables/captureBelt'

/**
 * Bouton de la ceinture de l'espace, à côté du Multi-EXP et du Croa (liste
 * Shlagédex). Même gabarit `UiBadgeButton` : la pastille donne le niveau.
 * Masqué tant que la ceinture n'est pas achetée.
 */
const { t } = useI18n()
const resistance = useResistanceStore()
const modal = useBeltModal()
const label = computed(() => t('components.belt.Button.label', { n: resistance.beltLevel }))
</script>

<template>
  <UiBadgeButton
    v-if="resistance.beltOwned"
    v-tooltip="label"
    :aria-label="label"
    :count="resistance.beltLevel"
    data-state="on"
    style="--cb-bg: rgb(192 38 211)"
    data-testid="belt-button"
    @click="modal.show()"
  >
    <span :class="[captureBelt.icon, captureBelt.iconClass]" aria-hidden="true" />
  </UiBadgeButton>
</template>
