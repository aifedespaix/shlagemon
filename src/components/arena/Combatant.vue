<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/**
 * Un combattant d'arène avant le duel : la carte de combat (contour rouge ennemi,
 * bleu allié, onglet de niveau) et, dessous, ses types en pastilles rondes à toucher.
 * `sprite` ajoute son image au-dessus, là où l'écran ne la montre pas ailleurs.
 * Les jetons --sc-* sont portés par `.scene`.
 */
defineProps<{
  mon: DexShlagemon
  side: 'player' | 'enemy'
  sprite?: boolean
}>()

const { t } = useI18n()
</script>

<template>
  <div class="scene combatant">
    <ShlagemonImage
      v-if="sprite"
      :id="mon.base.id"
      :alt="t(mon.base.name)"
      :shiny="mon.isShiny"
      :ultra="mon.isUltra"
      class="sprite"
    />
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
/* Hauteur réservée : la ligne ne saute pas quand l'image arrive. */
.combatant > .sprite {
  flex: none;
  height: clamp(48px, 8vh, 72px);
  margin-inline: auto;
}
/* Fait lire à la carte une largeur de « scène » étroite : densité réduite. */
.cq {
  container: scene / inline-size;
  min-width: 0;
}
/* Carte étroite (téléphone) : entre l'onglet de niveau et le bouton d'infos, le nom se
   coupait en plein mot. Il prend donc sa propre ligne, sur toute la largeur. */
@container scene (max-width: 179px) {
  .cq :deep(.head) {
    flex-wrap: wrap;
    justify-content: flex-end;
    row-gap: 2px;
    padding: 3px 6px 4px;
  }
  .cq :deep(.head .info-dot),
  .cq :deep(.head .owned),
  .cq :deep(.head .held) {
    order: 1;
    margin-block: calc((var(--seal-h) - 20px) / 2);
  }
  .cq :deep(.head .name) {
    order: 2;
    flex: 0 0 100%;
    font-size: 13px;
    text-align: center;
  }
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
