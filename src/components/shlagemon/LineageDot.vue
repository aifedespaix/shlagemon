<script setup lang="ts">
/**
 * Pastille de lignée posée sur le sprite d'un Shlagémon du Shlagédex :
 * orange avec le nombre de formes manquantes (centré), verte avec une coche
 * quand la lignée est complète. Une flèche en haut à droite dit qu'il manque une
 * évolution (le Shlagémon peut monter), une flèche en bas à gauche qu'il manque
 * une pré-évolution. Invisible pour une espèce sans évolution.
 */
const props = defineProps<{ baseId: string }>()
const { t } = useI18n()
const lineage = useLineageStore()
const status = computed(() => lineage.statusOf(props.baseId))
const label = computed(() => {
  const s = status.value
  if (s.complete)
    return t('components.shlagemon.LineageDot.complete')
  const base = t('components.shlagemon.LineageDot.missing', { n: s.missing.length }, s.missing.length)
  const hints = [
    s.missingAfter
      ? t('components.shlagemon.LineageDot.canEvolve')
      : '',
    s.missingBefore
      ? t('components.shlagemon.LineageDot.missingBefore')
      : '',
  ].filter(Boolean)
  return hints.length
    ? `${base}. ${hints.join(' · ')}`
    : base
})
</script>

<template>
  <span
    v-if="!status.single"
    v-tooltip="label"
    role="img"
    class="lineage-dot"
    :class="status.complete ? 'is-complete' : 'is-missing'"
    :aria-label="label"
  >
    <span v-if="status.complete" class="i-carbon-checkmark" aria-hidden="true" />
    <template v-else>
      {{ status.missing.length }}
      <span v-if="status.missingAfter" class="arrow arrow-up" aria-hidden="true">
        <span class="i-mdi:arrow-top-right-thick" />
      </span>
      <span v-if="status.missingBefore" class="arrow arrow-down" aria-hidden="true">
        <span class="i-mdi:arrow-bottom-left-thick" />
      </span>
    </template>
  </span>
</template>

<style scoped>
.lineage-dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  position: relative;
  min-width: 1.1rem;
  height: 1.1rem;
  border-radius: 999px;
  font-size: 0.65rem;
  font-weight: 800;
  line-height: 1;
  color: #fff;
  box-shadow: 0 0 0 1.5px rgb(255 255 255 / 0.95);
}
.dark .lineage-dot {
  box-shadow: 0 0 0 1.5px rgb(17 24 39 / 0.95);
}
.is-missing {
  background: rgb(217 119 6);
}
.is-complete {
  background: rgb(5 150 105);
  font-size: 0.65rem;
}

/* Flèches : pastilles blanches aux coins, lisibles sur n'importe quel sprite. */
.arrow {
  position: absolute;
  display: grid;
  place-items: center;
  width: 0.6rem;
  height: 0.6rem;
  border-radius: 999px;
  background: #fff;
  color: rgb(180 83 9);
  font-size: 0.5rem;
  box-shadow: 0 0 0 1px rgb(180 83 9 / 0.6);
}
.dark .arrow {
  background: rgb(17 24 39);
  color: rgb(251 191 36);
  box-shadow: 0 0 0 1px rgb(251 191 36 / 0.7);
}
.arrow-up {
  top: -0.25rem;
  right: -0.3rem;
}
.arrow-down {
  bottom: -0.25rem;
  left: -0.3rem;
}
</style>
