<script setup lang="ts">
import { tierRank } from '~/data/lootbox/tiers'

/**
 * Bouton de la barre de l'inventaire qui ouvre le gestionnaire de loot boxes.
 * Même gabarit que le Multi-EXP et les potions actives (`UiBadgeButton`) ; la
 * pastille et l'icône prennent la couleur de la boîte la plus rare. Sans boîte
 * il est grisé (il sert alors à revoir la dernière ouverture).
 */
const loot = useLootBoxStore()
const manager = useLootBoxManagerStore()
const { t } = useI18n()

const best = computed(() => loot.pending.reduce<number>((max, b) => Math.max(max, tierRank(b.tier)), -1))
const label = computed(() => loot.count
  ? t('components.lootbox.Button.some', { n: loot.count })
  : t('components.lootbox.Button.none'))
</script>

<template>
  <UiBadgeButton
    v-tooltip="label"
    :aria-label="label"
    :class="loot.count ? `loot-r${best} loot-btn` : ''"
    :count="loot.count"
    :dim="!loot.count"
    data-testid="lootbox-button"
    @click="manager.open()"
  >
    <span class="i-carbon-gift" aria-hidden="true" />
  </UiBadgeButton>
</template>

<style>
.loot-btn {
  --cb-bg: var(--lc);
  --cb-fg: var(--loot-on);
}
.loot-btn .i-carbon-gift {
  color: var(--lc);
}
</style>
