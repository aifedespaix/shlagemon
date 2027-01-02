<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'

/**
 * Le croquis d'un plan : un dessin propre à chaque village, le trajet en
 * pointillés rouges et la croix sur la cible. Les couleurs viennent de la feuille.
 */
defineProps<{ mission: VfMissionId }>()
</script>

<template>
  <svg viewBox="0 0 200 120" class="plan-art" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
      <!-- La Marne, l'étable, l'auberge qui émet et les veaux. -->
      <template v-if="mission === 'veaux'">
        <path d="M0 92q25-14 50 0t50 0 50 0 50 0M0 104q25-14 50 0t50 0 50 0 50 0" opacity="0.7" />
        <path d="M18 60V36l22-14 22 14v24zM32 60V46h16v14" />
        <path d="M132 58V30h44v28zM128 30h52l-8-12h-36zM154 18V4M146 8q-4 6 0 11M162 8q4 6 0 11" />
        <g v-for="x in [78, 102]" :key="x" :transform="`translate(${x} 20)`">
          <path d="M0 6h16v10H0zM16 6l6-4 3 7-9 3M3 16v6M13 16v6M4 9h5v4H4z" />
        </g>
        <path class="route" d="M8 110Q40 74 70 78T128 52" />
        <path class="mark" d="M140 40l16 14M156 40l-16 14" />
      </template>
      <!-- Le terrain de pétanque, le cochonnet et les gardes qui comptent. -->
      <template v-else-if="mission === 'boule'">
        <path d="M30 22h140v76H30z" />
        <circle cx="100" cy="60" r="4" />
        <circle v-for="(c, i) in [[82, 52], [118, 48], [112, 72], [76, 74], [132, 62]]" :key="i" :cx="c[0]" :cy="c[1]" r="8" />
        <path d="M76 52h12M112 48h12M106 72h12M70 74h12M126 62h12" opacity="0.6" />
        <g v-for="x in [48, 152]" :key="x" :transform="`translate(${x} 34)`">
          <circle r="5" /><path d="M0 5v16M-7 11h14M0 21l-6 9M0 21l6 9" />
        </g>
        <path d="M8 10h3M14 10h3M20 10h3M26 10h3M7 14l23-8" />
        <path class="route" d="M4 112Q40 108 60 90T96 64" />
        <path class="mark" d="M90 50l20 20M110 50L90 70" />
      </template>
      <!-- La route en cul-de-sac, le champ, la vache et l'arène. -->
      <template v-else-if="mission === 'paume'">
        <path d="M0 74h118M0 92h118M118 68v30" />
        <path d="M8 83h10M30 83h10M52 83h10M74 83h10M96 83h10" opacity="0.6" />
        <path d="M108 62V44h20v18M104 44h28" opacity="0.8" />
        <path d="M112 56h12M118 50v12" />
        <ellipse cx="158" cy="36" rx="30" ry="20" /><ellipse cx="158" cy="36" rx="17" ry="10" />
        <path d="M158 16V4l12 4-12 4" />
        <path d="M44 22h24v16H44zM68 22l10-6 3 10-13 5M48 38v9M63 38v9M50 27h8v6h-8z" />
        <path d="M6 16l4 8 4-8M20 46l4 8 4-8M86 20l4 8 4-8M96 46l4 8 4-8" opacity="0.6" />
        <path class="route" d="M10 118Q26 58 72 52T142 42" />
        <path class="mark" d="M150 28l16 16M166 28l-16 16" />
      </template>
      <!-- La mer, les mouettes, le poulailler aux œufs sous clé. -->
      <template v-else-if="mission === 'caca'">
        <path d="M0 78q10-8 20 0t20 0 20 0M0 94q10-8 20 0t20 0 20 0 20 0M0 110q10-8 20 0t20 0 20 0 20 0 20 0" opacity="0.7" />
        <path d="M200 66Q150 62 128 80T110 120" />
        <path d="M136 58V28h46v30zM130 28l29-18 29 18" />
        <path d="M146 58V36M156 58V36M166 58V36M176 58V36" opacity="0.6" />
        <ellipse cx="124" cy="54" rx="5" ry="7" /><ellipse cx="114" cy="56" rx="4" ry="5" />
        <path d="M30 24q7-8 12 0 5-8 12 0M70 42q6-7 10 0 4-7 10 0M58 12q4-5 7 0 3-5 7 0" />
        <path d="M12 84h30l-6 12H18zM27 84V66l14 14H27" />
        <path class="route" d="M44 86Q92 96 128 74t32-26" />
        <path class="mark" d="M152 34l16 16M168 34l-16 16" />
      </template>
      <!-- Les tours, la boîte « X » et la file d'attente. -->
      <template v-else-if="mission === 'cassos'">
        <path d="M0 104h200" />
        <path d="M12 104V24h30v80M48 104V44h26v60" />
        <path v-for="y in [34, 48, 62, 76, 90]" :key="y" :d="`M18 ${y}h6M30 ${y}h6`" opacity="0.6" />
        <path v-for="y in [56, 70, 86]" :key="y" :d="`M54 ${y}h5M64 ${y}h5`" opacity="0.6" />
        <path d="M134 104V40h54v64M152 104V80h18v24M128 40h66" />
        <path d="M154 50l14 20M168 50l-14 20" stroke-width="4" />
        <g v-for="x in [92, 106, 120]" :key="x" :transform="`translate(${x} 78)`">
          <circle r="5" /><path d="M0 5v13M-6 10h12M0 18l-5 8M0 18l5 8" />
        </g>
        <path class="route" d="M8 116Q60 118 84 110T158 94" />
        <path class="mark" d="M153 86l16 14M169 86l-16 14" />
      </template>
      <!-- Le labyrinthe du dojo et la sortie que personne ne trouve. -->
      <template v-else-if="mission === 'clito'">
        <path d="M48 16h104v92H116M92 108H48V16" />
        <path d="M66 16v26h30M48 62h34v24M152 40h-34v28M100 108V84h34V68M96 30h34M82 62h20" opacity="0.75" />
        <path d="M30 20q-14 10 0 22M170 24h22l-6 6 6 6h-22M8 88l8-14 8 14z" />
        <circle cx="108" cy="54" r="7" />
        <path class="route" d="M104 118V96H92V74h14V62" />
        <path class="mark" d="M101 47l14 14M115 47l-14 14" />
      </template>
      <!-- La Citadelle, l'usine et le mur à moitié fini. -->
      <template v-else>
        <path d="M0 106h200" />
        <path d="M112 106V46h12V34h10v12h16V34h10v12h16V34h10v12h8v60M142 106V84q10-12 20 0v22" />
        <path d="M168 34V18l8-2v18M172 12q2-8 12-6" />
        <path d="M8 106V66h72v18H62v10H44v12M8 80h72M8 93h36M26 66v14M54 66v14M40 80v13M22 93v13" />
        <path d="M58 106l10-7 8 7zM82 106l6-5 7 5" />
        <path class="route" d="M4 116h82q16 0 20-20t34-14h10" />
        <path class="mark" d="M145 60l16 16M161 60l-16 16" />
      </template>
    </g>
  </svg>
</template>

<style scoped>
.plan-art {
  display: block;
  width: 100%;
  height: 100%;
}
.route {
  stroke: var(--plan-red, #c2102c);
  stroke-width: 3;
  stroke-dasharray: 5 6;
}
.mark {
  stroke: var(--plan-red, #c2102c);
  stroke-width: 5;
}
</style>
