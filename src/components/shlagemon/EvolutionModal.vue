<script setup lang="ts">
const store = useEvolutionStore()
const { t } = useI18n()

/**
 * Fermeture par l'utilisateur (Échap, clic extérieur, croix) = refus. Quand la
 * file est vide, c'est la fermeture normale après une réponse : rien à refuser.
 */
function onClose() {
  if (store.pending)
    store.reject()
}
</script>

<template>
  <!-- We only bind the visibility as a prop because `isVisible` is a
       computed value without a setter. Using `v-model` would attempt to
       write to it and trigger an error. -->
  <UiModal
    :model-value="store.isVisible"
    :title="t('components.shlagemon.EvolutionModal.evolveTitle', { name: store.pending ? t(store.pending.mon.base.name) : '' })"
    :close-on-outside-click="false"
    @close="onClose"
  >
    <div class="flex flex-col items-center gap-4">
      <p v-if="store.total > 1" class="text-sm opacity-70" data-test="evolution-counter">
        {{ t('components.shlagemon.EvolutionModal.counter', { current: store.position, total: store.total }) }}
      </p>
      <p class="text-center">
        {{ t('components.shlagemon.EvolutionModal.question', {
          from: store.pending ? t(store.pending.mon.base.name) : '',
          to: store.pending ? t(store.pending.to.name) : '',
        }) }}
      </p>
      <ShlagemonEvolutionMergeNotice
        v-if="store.pending"
        :mon="store.pending.mon"
        :to="store.pending.to"
        class="w-full"
      />
      <div class="flex gap-2">
        <UiButton type="valid" class="flex items-center gap-1" @click="store.accept">
          <div i-carbon-checkmark />
          {{ t('components.shlagemon.EvolutionModal.yes') }}
        </UiButton>
        <UiButton type="danger" class="flex items-center gap-1" @click="store.reject">
          <div i-carbon-close />
          {{ t('components.shlagemon.EvolutionModal.no') }}
        </UiButton>
      </div>
    </div>
  </UiModal>
</template>
