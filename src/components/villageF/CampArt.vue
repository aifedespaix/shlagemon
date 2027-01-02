<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'

/**
 * La tente d'un village au campement : habitée par ceux qu'on a sortis de là,
 * vide tant que le village est tenu.
 */
defineProps<{ mission: VfMissionId, home: boolean }>()
</script>

<template>
  <svg viewBox="0 6 104 63" class="camp-art" :class="{ 'camp-art--empty': !home }" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <g stroke="#15131c" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
      <ellipse cx="50" cy="63" rx="46" ry="5" fill="rgb(0 0 0 / 0.18)" stroke="none" />
      <path class="tent" d="M6 62L34 14l28 48z" fill="#e1795a" />
      <path class="tent-door" d="M34 34l-11 28h22z" fill="#3a2a24" />
      <template v-if="home">
        <!-- Les veaux sauvés, et Mamie Roupille qui dort enfin sans casque. -->
        <template v-if="mission === 'veaux'">
          <path d="M60 40h24v16H60z" fill="#fbf9f4" />
          <path d="M84 40l10-8 4 12-14 4M64 56v7M80 56v7" fill="#fbf9f4" />
          <path d="M68 42h8v8h-8z" fill="#15131c" />
        </template>
        <!-- Les boulistes, leurs boules sous le bras. -->
        <template v-else-if="mission === 'boule'">
          <circle cx="74" cy="28" r="9" fill="#f2c9a0" />
          <path d="M62 24q12-12 24 0z" fill="#3f6fb0" />
          <path d="M62 62q0-24 12-24t12 24z" fill="#fbf9f4" />
          <circle cx="66" cy="50" r="6" fill="#c6ccd4" />
          <circle cx="90" cy="58" r="5" fill="#c6ccd4" />
        </template>
        <!-- La vache du cul-de-sac. -->
        <template v-else-if="mission === 'paume'">
          <path d="M60 36h30v18H60z" fill="#fbf9f4" />
          <path d="M63 54v9M72 54v9M80 54v9M87 54v9" fill="none" />
          <path d="M60 36l-10-6-3 12 13 4" fill="#fbf9f4" />
          <path d="M68 36q8 10 14 0z" fill="#15131c" />
          <path d="M50 30l-2-6M56 31l2-6" fill="none" />
        </template>
        <!-- Les poules et les œufs sortis de garde à vue. -->
        <template v-else-if="mission === 'caca'">
          <path d="M62 44q0-14 14-14 0-10 10-8t4 16q2 16-14 16t-14-10z" fill="#fbf9f4" />
          <path d="M92 28l6 2-6 4M84 22q2-8 6-2" fill="#e1122f" />
          <ellipse cx="62" cy="60" rx="4" ry="5" fill="#ffe8b0" />
          <ellipse cx="96" cy="60" rx="4" ry="5" fill="#ffe8b0" />
        </template>
        <!-- La file de la boîte de nuit, qui danse enfin. -->
        <template v-else-if="mission === 'cassos'">
          <circle cx="70" cy="28" r="7" fill="#f2c9a0" />
          <path d="M70 35v16M70 40l-10-12M70 40l9 4M70 51l-7 12M70 51l7 12" fill="none" />
          <circle cx="89" cy="34" r="6" fill="#c98d6b" />
          <path d="M89 40v13M89 45l8-10M89 45l-7 4M89 53l-5 10M89 53l5 10" fill="none" />
          <path d="M80 18V8l8-2v10" fill="none" />
        </template>
        <!-- L'élève du dojo qui a trouvé la sortie. -->
        <template v-else-if="mission === 'clito'">
          <circle cx="76" cy="26" r="9" fill="#f2c9a0" />
          <path d="M67 23h18" stroke="#c2102c" stroke-width="4" />
          <path d="M64 62l4-24h16l4 24z" fill="#fbf9f4" />
          <path d="M67 48h18" stroke-width="4" />
        </template>
        <!-- Les maçons, qui rentrent chez eux avec leur truelle. -->
        <template v-else>
          <circle cx="74" cy="30" r="8" fill="#c98d6b" />
          <path d="M63 27q11-16 22 0z" fill="#ffd23f" />
          <path d="M62 62q0-22 12-22t12 22z" fill="#6a9fc9" />
          <path d="M86 48l6-4M88 38l12 2-6 8z" fill="#c6ccd4" />
        </template>
      </template>
    </g>
  </svg>
</template>

<style scoped>
.camp-art {
  display: block;
  width: 100%;
  height: 100%;
}
.camp-art--empty .tent {
  fill: #a8a29a;
}
.camp-art--empty .tent-door {
  fill: #6b6660;
}
:global(html.dark .camp-art--empty .tent) {
  fill: #57535f;
}
:global(html.dark .camp-art--empty .tent-door) {
  fill: #2c2933;
}
</style>
