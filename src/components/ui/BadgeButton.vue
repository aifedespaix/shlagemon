<script setup lang="ts">
/**
 * Bouton d'outil à icône avec pastilles incrustées dans ses coins. Même gabarit
 * pour le Multi-EXP du Shlagédex, les potions actives et les loot boxes de
 * l'inventaire : bouton carré `outline`, pastille principale en haut à droite
 * (nombre d'éléments actifs), pastille secondaire en bas à droite (places libres,
 * nouveauté), grisé quand il n'y a rien d'actif.
 *
 * La couleur des pastilles se règle avec `--cb-bg` / `--cb-fg` (classe du parent
 * ou attribut `style`) ; l'icône se met dans le slot par défaut, les pastilles
 * spéciales dans `#badges` (classes `ui-corner-badge--tr` / `--br` / `--soft`).
 */
defineProps<{
  /** Pastille haut droite ; masquée si vide ou 0. */
  count?: number | string
  /** Grisé : rien d'actif. */
  dim?: boolean
}>()
</script>

<template>
  <UiButton
    :class="{ 'saturate-0': dim }"
    icon
    size="xs"
    variant="outline"
    type="primary"
  >
    <slot />
    <span v-if="count" class="ui-corner-badge ui-corner-badge--tr" aria-hidden="true">{{ count }}</span>
    <slot name="badges" />
  </UiButton>
</template>

<style>
/* Pastille incrustée : même taille et même placement partout. Le parent est `relative`. */
.ui-corner-badge {
  position: absolute;
  display: inline-flex;
  height: 0.75rem;
  min-width: 0.75rem;
  align-items: center;
  justify-content: center;
  padding: 0 0.125rem;
  border-radius: 9999px;
  background: var(--cb-bg, rgb(var(--brand-600)));
  color: var(--cb-fg, #fff);
  font-size: 8px;
  font-weight: 600;
  line-height: 0.75rem;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
.ui-corner-badge--tr {
  right: 0.125rem;
  top: 0.125rem;
}
.ui-corner-badge--br {
  right: 0.125rem;
  bottom: 0.125rem;
}
.ui-corner-badge--soft {
  background: rgb(229 231 235);
  color: rgb(31 41 55);
}
.dark .ui-corner-badge--soft {
  background: rgb(55 65 81);
  color: rgb(243 244 246);
}
</style>
