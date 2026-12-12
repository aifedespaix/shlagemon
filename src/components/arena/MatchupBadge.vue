<script setup lang="ts">
import type { MatchupKind } from '~/utils/arenaMatchup'

/**
 * Avantage de types d'un duel, du point de vue de ton Shlagémon.
 * Couleur ET forme (flèche) : jamais la couleur seule.
 */
const props = defineProps<{
  kind: MatchupKind
  /** Icône seule (colonne étroite), le libellé reste lisible pour les lecteurs d'écran. */
  compact?: boolean
}>()

const { t } = useI18n()
const icon = computed(() => ({
  good: 'i-carbon-caret-up',
  even: 'i-carbon-subtract',
  bad: 'i-carbon-caret-down',
})[props.kind])
const label = computed(() => t(`components.arena.MatchupBadge.${props.kind}`))
</script>

<template>
  <span
    v-tooltip="label"
    class="matchup"
    :class="`is-${kind}`"
    :aria-label="label"
    role="img"
  >
    <span :class="icon" aria-hidden="true" />
    <span v-if="!compact" class="matchup-label">{{ label }}</span>
  </span>
</template>

<style scoped>
.matchup {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 20px;
  padding: 0 6px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 800;
  line-height: 1;
  white-space: nowrap;
}
.matchup span:first-child {
  font-size: 16px;
}
.is-good {
  background: var(--sc-chip-new-bg, #dcfce7);
  color: var(--sc-chip-new-fg, #166534);
}
.is-bad {
  background: var(--sc-stripe-red-a, #fee2e2);
  color: var(--sc-stripe-red-fg, #7f1d1d);
}
.is-even {
  background: var(--sc-stripe-a, #e2e8f0);
  color: var(--sc-stripe-fg, #334155);
}
</style>
