<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/**
 * Un combattant d'arène avant le duel : la carte de combat (contour rouge ennemi,
 * bleu allié, onglet de niveau) et, dessous, ses types en pastilles rondes à toucher.
 * Les jetons --sc-* sont portés par `.scene`.
 */
defineProps<{
  mon: DexShlagemon
  side: 'player' | 'enemy'
}>()
</script>

<template>
  <div class="scene combatant">
    <div class="cq">
      <BattleInfoCard
        :side="side"
        :mon="mon"
        :hp="mon.hp"
        :max-hp="mon.hp"
        :color="side === 'enemy' ? '#ef4444' : '#3b82f6'"
        style="--card-w: 100%"
      />
    </div>
    <div class="types" :class="`is-${side}`">
      <slot name="aside" />
      <ShlagemonTypeIcon v-for="type in mon.base.types" :key="type.id" :value="type" size="lg" />
    </div>
  </div>
</template>

<style scoped>
.combatant {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  background: none;
}
/* Fait lire à la carte une largeur de « scène » étroite : densité réduite. */
.cq {
  container: scene / inline-size;
  min-width: 0;
}
/* Étroit : le nom prime sur les PV (qui sont ceux du combat, pas un critère de choix). */
.cq:deep(.hp-inline) {
  display: none;
}
.types {
  display: flex;
  gap: 8px;
  min-height: 32px;
}
.types.is-enemy {
  justify-content: flex-start;
}
.types.is-player {
  justify-content: flex-end;
}
.types :slotted(.aside) {
  margin-right: auto;
}
</style>
