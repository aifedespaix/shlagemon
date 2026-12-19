<script setup lang="ts">
/**
 * Image unique d'un Shlagémon : toute l'app passe par ce composant, qui est le
 * seul endroit où l'apparence shiny est appliquée (classe `shlagemon-image--shiny`).
 */
const props = withDefaults(defineProps<{
  id: string
  alt?: string
  shiny?: boolean
  /** Forme ultra shiny : teinte animée et sprite plus grand (prime sur `shiny`). */
  ultra?: boolean
  widths?: number[]
  formats?: Array<'avif' | 'webp' | 'png'>
}>(), {
  alt: '',
  widths: () => [512, 1024],
  formats: () => ['avif', 'webp'],
})

const src = computed(() => `/shlagemons/${props.id}/${props.id}.webp`)
</script>

<template>
  <UiSmartPicture
    :src="src"
    :alt="props.alt"
    :widths="props.widths"
    :formats="props.formats"
    sizes="(max-width:640px) 100vw, 384px"
    class="block h-full max-h-full max-w-sm min-h-0 w-full"
    :class="{ 'shlagemon-image--shiny': props.shiny && !props.ultra, 'shlagemon-image--ultra': props.ultra }"
  />
</template>

<!--
  Volontairement NON scoped : un sélecteur scoped (`.x[data-v-…] img`) dépend de
  l'attribut de portée posé sur la racine du composant enfant, et celui-ci est
  absent du <picture> dans le build de production (filtre jamais appliqué).
  Aucune dépendance à une animation : le filtre est statique.
-->
<style>
.shlagemon-image--shiny img {
  filter: hue-rotate(180deg);
}
/* Ultra shiny : même principe, mais la teinte tourne en continu et le sprite est un peu plus grand. */
.shlagemon-image--ultra img {
  filter: hue-rotate(90deg) saturate(1.5);
  transform: scale(1.14);
  transform-origin: 50% 90%;
  animation: shlagemon-ultra-hue 7s linear infinite;
}
@keyframes shlagemon-ultra-hue {
  to {
    filter: hue-rotate(450deg) saturate(1.5);
  }
}
@media (prefers-reduced-motion: reduce) {
  .shlagemon-image--ultra img {
    animation: none;
  }
}
</style>
