<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { cardBackIds } from '~/data/cosmetics'

/**
 * La carte à collectionner par-dessus la fiche : on la touche (hors description)
 * pour voir son dos, la croix ramène à la fiche.
 */
const props = defineProps<{ mon: DexShlagemon }>()
const open = defineModel<boolean>({ required: true })

const { t } = useI18n()
const audio = useAudioStore()
const cosmetics = useCosmeticsStore()
const flipped = ref(false)
/** Explication d'un dos pas encore gagné. */
const note = ref('')

watch(open, (value) => {
  if (value)
    flipped.value = false
})
watch(flipped, () => note.value = '')

function pick(back: string) {
  if (!cosmetics.hasCardBack(back)) {
    note.value = t('components.shlagemon.CardModal.locked')
    return
  }
  note.value = ''
  cosmetics.cardBack = back
  audio.playSynthSfx('click')
}
</script>

<template>
  <UiModal v-model="open" size="sm" fill content-padding="none" class="shlag-card-modal" :aria-label="t(props.mon.base.name)">
    <div class="stage">
      <ShlagemonCollectorCard v-model:flipped="flipped" :mon="props.mon" />
    </div>
    <!-- La place est toujours réservée : la carte ne bouge pas en se retournant. -->
    <div class="backs" :class="{ 'is-shown': flipped }" :inert="!flipped">
      <p class="note" role="status">
        {{ note || t('components.shlagemon.CardModal.backs') }}
      </p>
      <div class="swatches">
        <button
          v-for="back in cardBackIds"
          :key="back"
          type="button"
          class="swatch"
          :class="[`swatch-${back}`, { 'is-active': cosmetics.cardBack === back }]"
          :aria-pressed="cosmetics.cardBack === back"
          :aria-disabled="!cosmetics.hasCardBack(back)"
          :aria-label="t(`components.shlagemon.CardModal.names.${back}`)"
          :data-back="back"
          @click="pick(back)"
        >
          <span v-if="!cosmetics.hasCardBack(back)" class="i-carbon-locked" aria-hidden="true" />
        </button>
      </div>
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
  margin: 3.5rem 0.75rem 0.5rem;
  perspective: 1400px;
}
.backs {
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 0 0.5rem 0.75rem;
  color: #e5e7eb;
  visibility: hidden;
}
.backs.is-shown {
  visibility: visible;
}
.note {
  min-height: 2rem;
  margin: 0;
  font-size: 0.75rem;
  line-height: 1rem;
  text-align: center;
}
.swatches {
  display: flex;
  gap: 0.35rem;
}
.swatch {
  display: grid;
  width: 2.5rem;
  height: 3.25rem;
  place-items: center;
  border: 2px solid #374151;
  border-radius: 0.5rem;
  cursor: pointer;
}
.swatch.is-active {
  border-color: #fff;
  outline: 2px solid rgb(var(--brand-500));
}
.swatch[aria-disabled='true'] {
  filter: brightness(0.6) saturate(0.6);
}
.swatch-meute {
  background: linear-gradient(#a4562f 50%, #e6d5ab 50%);
}
.swatch-or {
  background: linear-gradient(135deg, #8a6a12, #ffe489 40%, #b8891a 60%, #fff0ad);
}
.swatch-fluo {
  background: repeating-linear-gradient(115deg, #2a1250 0 7px, #39ff14 7px 9px, #2a1250 9px 16px, #ff2fb3 16px 18px);
}
.swatch-carrelage {
  background:
    repeating-linear-gradient(0deg, transparent 0 9px, #2b231866 9px 10px),
    repeating-linear-gradient(90deg, #dbe7e4 0 9px, #2b231866 9px 10px);
}
.swatch-tapis {
  background: linear-gradient(#14683f 44%, #b3261e 44% 56%, #0f5132 56%);
}
.swatch-anomalie {
  background: linear-gradient(#3b0a1e 44%, #ff2f6d 44% 56%, #0b0b0f 56%);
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
