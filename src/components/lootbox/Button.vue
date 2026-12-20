<script setup lang="ts">
import { tierRank } from '~/data/lootbox/tiers'

/**
 * Bouton de la barre de l'inventaire qui ouvre le gestionnaire de loot boxes.
 * Dès qu'il y a une boîte à ouvrir il prend la couleur de la plus rare et
 * affiche le nombre ; sans boîte il reste neutre (rejeu de la dernière ouverture).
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
  <button
    v-tooltip="label"
    type="button"
    class="list-toolbar-btn loot-btn"
    :class="loot.count ? [`loot-r${best}`, 'is-full'] : ''"
    :aria-label="label"
    data-testid="lootbox-button"
    @click="manager.open()"
  >
    <span :class="loot.count ? 'i-carbon-gift-filled' : 'i-carbon-gift'" aria-hidden="true" />
    <span v-if="loot.count" class="loot-btn-count" aria-hidden="true">{{ loot.count }}</span>
  </button>
</template>

<style>
.loot-btn {
  position: relative;
}
.list-toolbar-btn.loot-btn.is-full {
  border-color: var(--lc);
  background: var(--ls);
  color: var(--lc);
}
.loot-btn-count {
  position: absolute;
  top: -0.4rem;
  right: -0.4rem;
  min-width: 1.1rem;
  padding: 0 0.2rem;
  background: var(--lc);
  color: var(--loot-on);
  font-size: 0.7rem;
  font-weight: 800;
  line-height: 1.1rem;
  text-align: center;
}
.loot-btn.is-full > span:first-child {
  animation: loot-btn-bob 2.4s ease-in-out infinite;
}
@keyframes loot-btn-bob {
  0%,
  70%,
  100% {
    transform: rotate(0);
  }
  76% {
    transform: rotate(-12deg);
  }
  84% {
    transform: rotate(10deg);
  }
  92% {
    transform: rotate(-6deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .loot-btn.is-full > span:first-child {
    animation: none;
  }
}
</style>
