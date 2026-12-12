<script setup lang="ts">
/**
 * Croix de fermeture d'un panneau, même style que celle du gabarit modal :
 * bouton fantôme neutre, cible de 44 px. Posée tout à droite d'un en-tête de
 * 32 px de haut : les marges négatives rendent la hauteur au panneau.
 */
defineProps<{
  /** Libellé accessible (ex. « Fermer Inventaire »). */
  label: string
}>()
const emit = defineEmits<{ (e: 'click', event: MouseEvent): void }>()
</script>

<template>
  <UiButton
    v-tooltip="label"
    variant="ghost"
    tone="neutral"
    native-type="button"
    :aria-label="label"
    class="panel-close shrink-0 -my-1.5"
    @pointerdown.stop
    @click.stop="emit('click', $event)"
  >
    <span class="i-carbon-close text-xl" aria-hidden="true" />
  </UiButton>
</template>

<style scoped>
.panel-close {
  --btn-r: 0.75rem;
  width: 2.75rem;
  padding: 0;
}
</style>
