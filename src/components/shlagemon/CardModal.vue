<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/**
 * La carte à collectionner par-dessus la fiche : on la touche (hors description)
 * pour voir son dos, la croix ramène à la fiche.
 */
const props = defineProps<{ mon: DexShlagemon }>()
const open = defineModel<boolean>({ required: true })

const { t } = useI18n()
const flipped = ref(false)

watch(open, (value) => {
  if (value)
    flipped.value = false
})
</script>

<template>
  <UiModal v-model="open" size="sm" fill content-padding="none" class="shlag-card-modal" :aria-label="t(props.mon.base.name)">
    <div class="stage">
      <ShlagemonCollectorCard v-model:flipped="flipped" :mon="props.mon" />
    </div>
  </UiModal>
</template>

<style scoped>
/* La croix garde sa place au-dessus : la carte occupe tout le reste. */
.stage {
  container-type: size;
  display: grid;
  flex: 1;
  min-height: 26rem;
  place-items: center;
  margin: 3.5rem 0.75rem 0.75rem;
  perspective: 1400px;
}
</style>

<!-- Non scoped : la modale est téléportée hors du composant. -->
<style>
.shlag-card-modal .modal-content {
  background: #111827;
}
.shlag-card-modal .modal-close {
  color: #e5e7eb !important;
}
</style>
