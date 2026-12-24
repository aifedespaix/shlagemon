<script setup lang="ts">
/**
 * Plus personne ne monte avec le principal actuel : on propose d'aller chercher
 * ceux qui attendent (changer de principal, avec ou sans aller dans une zone
 * faite pour lui), sans l'imposer. Posée seulement au calme : ni combat de dresseur, de roi ou
 * d'arène, ni évolution, ni autre question en cours.
 */
const { t } = useI18n()
const auto = useMultiExpAutoStore()
const mode = useMultiExpModalStore()
const panel = useMainPanelStore()
const arena = useArenaStore()
const evolution = useEvolutionStore()
const principalChange = usePrincipalChangeStore()
const dex = useShlagedexStore()
const zone = useZoneStore()

const calm = computed(() => (panel.current === 'battle' || panel.current === 'village')
  && !arena.inBattle && !evolution.blocking && !mode.isVisible && !principalChange.pending)

const open = computed({
  get: () => !!auto.offer && calm.value && (auto.asking || auto.offerIsNew),
  set: (value: boolean) => {
    if (!value)
      auto.declineOffer()
  },
})
const offer = computed(() => auto.offer)
const travel = computed(() => offer.value?.zone && offer.value.zone.id !== zone.currentId
  ? offer.value.zone
  : null)
</script>

<template>
  <UiModal v-model="open" guard-taps size="sm" :title="t('components.multiExp.OfferModal.title')">
    <div v-if="offer" class="flex flex-col gap-3 text-sm">
      <p>{{ t('components.multiExp.OfferModal.waiting', { n: offer.team.length }) }}</p>
      <ul class="flex flex-wrap gap-1">
        <li v-for="mon in offer.team" :key="mon.id" class="w-10 flex flex-col items-center text-xs font-bold">
          <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="h-9 w-9 object-contain" />
          {{ mon.lvl }}
        </li>
      </ul>
      <p class="rounded-lg bg-gray-100 p-2 dark:bg-white/5">
        {{ t('components.multiExp.OfferModal.principal', { name: t(offer.principal.base.name), lvl: offer.principal.lvl, now: dex.activeShlagemon?.lvl }) }}
      </p>
    </div>
    <template #footer>
      <div v-if="offer" class="flex flex-col gap-2">
        <UiButton v-if="travel" @click="auto.acceptOffer(true)">
          {{ t('components.multiExp.OfferModal.go', { zone: t(travel.name), min: travel.minLevel, max: travel.maxLevel }) }}
        </UiButton>
        <UiButton :variant="travel ? 'outline' : 'solid'" @click="auto.acceptOffer()">
          {{ t(`components.multiExp.OfferModal.${travel ? 'changeOnly' : 'change'}`) }}
        </UiButton>
        <p v-if="travel && offer.tooWeakHere" class="text-center text-xs text-amber-700 dark:text-amber-300">
          {{ t('components.multiExp.OfferModal.tooWeak') }}
        </p>
        <UiButton variant="tonal" tone="neutral" @click="auto.declineOffer()">
          {{ t('components.multiExp.OfferModal.stay') }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
