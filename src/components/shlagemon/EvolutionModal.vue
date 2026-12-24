<script setup lang="ts">
const store = useEvolutionStore()
const { t } = useI18n()
const name = computed(() => store.pending
  ? t(store.pending.mon.base.name)
  : '')
const to = computed(() => store.pending
  ? t(store.pending.to.name)
  : '')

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
  <!-- On lie seulement la visibilité : `isVisible` est un computed sans setter,
       un `v-model` tenterait d'y écrire. -->
  <UiModal
    guard-taps
    :guard-key="store.pending?.mon.id"
    :model-value="store.isVisible"
    :title="t('components.shlagemon.EvolutionModal.title')"
    :close-on-outside-click="false"
    @close="onClose"
  >
    <div v-if="store.pending" class="flex flex-col gap-4">
      <p
        v-if="store.total > 1"
        class="self-start rounded-full bg-brand-500/15 px-2.5 py-0.5 text-xs text-brand-ink font-semibold"
        data-test="evolution-counter"
      >
        {{ t('components.shlagemon.EvolutionModal.counter', { current: store.position, total: store.total }) }}
      </p>
      <!-- Suspense : la nouvelle forme reste cachée, on ne voit que la silhouette. -->
      <div class="evolution-teaser" data-test="evolution-teaser">
        <div class="evolution-teaser__glow" />
        <div class="evolution-teaser__sprite" style="filter: brightness(0) invert(1)">
          <ShlagemonImage :id="store.pending.mon.base.id" :shiny="store.pending.mon.isShiny" :ultra="!!store.pending.mon.isUltra" />
        </div>
        <p class="relative mt-2 font-bold">
          {{ t('components.shlagemon.EvolutionModal.trembles', { name }) }}
        </p>
        <p class="relative text-sm opacity-70">
          {{ t('components.shlagemon.EvolutionModal.hint', { to }) }}
        </p>
      </div>
      <ShlagemonEvolutionMergeNotice
        :mon="store.pending.mon"
        :to="store.pending.to"
        class="w-full"
      />
      <div class="flex flex-col gap-2">
        <UiButton block size="lg" data-test="evolution-accept" @click="store.accept">
          {{ t('components.shlagemon.EvolutionModal.yes') }}
        </UiButton>
        <UiButton block size="lg" variant="outline" tone="neutral" data-test="evolution-refuse" @click="store.reject">
          {{ t('components.shlagemon.EvolutionModal.no') }}
        </UiButton>
      </div>
      <p class="text-center text-xs opacity-70 -mt-1">
        {{ t('components.shlagemon.EvolutionModal.refuseNote') }}
      </p>
    </div>
  </UiModal>
</template>

<style scoped>
.evolution-teaser {
  position: relative;
  border-radius: 0.875rem;
  background: #0d1020;
  color: #fff;
  overflow: hidden;
  padding: 1rem 0.75rem 0.875rem;
  text-align: center;
}
.evolution-teaser__glow {
  position: absolute;
  left: 50%;
  top: 40%;
  width: 13rem;
  height: 13rem;
  translate: -50% -50%;
  border-radius: 50%;
  background: radial-gradient(circle, rgb(255 255 255 / 0.22), transparent 65%);
}
.evolution-teaser__sprite {
  position: relative;
  width: min(8.25rem, 40vw);
  aspect-ratio: 1;
  margin: 0 auto;
  opacity: 0.92;
}
</style>
