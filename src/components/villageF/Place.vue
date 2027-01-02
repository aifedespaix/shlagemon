<script setup lang="ts">
/** Dessin d'un lieu du Village F, dans le style plat des cinématiques. */
defineProps<{ kind: 'radio' | 'douane' | 'wall' | 'room' | 'boat' | 'pier' | 'plans' | 'training' | 'camp' }>()
</script>

<template>
  <svg viewBox="0 0 100 76" class="place-art" aria-hidden="true">
    <ellipse v-if="kind !== 'boat' && kind !== 'pier'" cx="50" cy="69" rx="44" ry="6" fill="rgb(0 0 0 / 0.18)" />
    <g stroke="#15131c" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">
      <template v-if="kind === 'radio'">
        <path d="M16 68V40h48v28z" fill="#e9dcb8" />
        <path d="M12 42l28-16 28 16z" fill="#c2413b" />
        <rect x="23" y="50" width="12" height="18" fill="#6b4a2b" />
        <rect x="42" y="47" width="15" height="11" fill="#ffd23f" />
        <path d="M72 68l9-60 9 60M76 42h10M74 55h14" fill="none" />
        <circle cx="81" cy="8" r="4" fill="#ff5a4d" />
        <path class="wave" d="M70 4q-6 8 0 16M92 4q6 8 0 16" fill="none" />
      </template>
      <template v-else-if="kind === 'douane'">
        <path d="M10 68V30h34v38z" fill="#5b8fb9" />
        <path d="M6 31h42l-4-13H10z" fill="#fbf9f4" />
        <path d="M17 18l-3 13M27 18v13M37 18l3 13" fill="none" stroke="#e1122f" stroke-width="4.5" stroke-linecap="butt" />
        <path d="M6 31h42l-4-13H10z" fill="none" />
        <rect x="17" y="38" width="20" height="14" fill="#1d2b3a" />
        <path d="M44 52h48v8H44z" fill="#f4f1ea" />
        <path d="M54 52l-5 8M70 52l-5 8M86 52l-5 8" stroke="#c2413b" stroke-width="6" fill="none" />
        <circle cx="46" cy="56" r="6" fill="#ffd23f" />
        <path d="M88 60v9" fill="none" />
      </template>
      <template v-else-if="kind === 'wall'">
        <path d="M8 68V22h22v-4h26v5h18v-3h18v48z" fill="#c98d6b" />
        <path d="M8 38h84M8 54h84M30 22v16M64 23v15M20 38v16M48 38v16M76 38v16M34 54v14M66 54v14" fill="none" stroke="rgb(0 0 0 / 0.28)" />
        <path d="M30 60l10-30 10 30M34 49h14" fill="none" stroke="#c2102c" stroke-width="5" />
        <circle cx="50" cy="46" r="21" fill="none" stroke="#c2102c" stroke-width="5" />
        <rect x="76" y="48" width="11" height="20" rx="3" fill="#2fbf71" />
        <path d="M79 48v-5h5v5" fill="#f4f1ea" />
      </template>
      <template v-else-if="kind === 'room'">
        <path d="M18 68V36h62v32z" fill="#f4f1ea" />
        <path d="M12 38l37-26 37 26z" fill="#6a4fb0" />
        <rect x="29" y="47" width="14" height="21" fill="#6b4a2b" />
        <rect x="54" y="45" width="17" height="13" fill="#ffd23f" />
        <path d="M62 45v13M54 51h17" fill="none" />
        <path d="M70 26V14h9v19" fill="#c2413b" />
        <path class="smoke" d="M75 9q6-4 1-8" fill="none" stroke="#f4f1ea" />
      </template>
      <!-- Le QG : une tente, et la table des plans. -->
      <template v-else-if="kind === 'plans'">
        <path d="M8 40L50 8l42 32z" fill="#4f7d4a" />
        <path d="M16 38v30M84 38v30" stroke="#6b4a2b" stroke-width="4" />
        <path d="M22 50h56v8H22z" fill="#c98f55" />
        <path d="M28 58v11M72 58v11" stroke="#6b4a2b" stroke-width="4" />
        <path d="M30 50l4-12h32l4 12z" fill="#fbf9f4" />
        <path d="M37 47q8-8 14-2t12-3" fill="none" stroke="#c2102c" stroke-dasharray="3 4" />
        <path d="M58 40l6 6M64 40l-6 6" stroke="#c2102c" />
        <path d="M50 8V2l10 3-10 3" fill="#e1122f" />
      </template>
      <!-- L'entraînement : un mannequin de paille et sa cible. -->
      <template v-else-if="kind === 'training'">
        <path d="M30 68V26M14 36h32M22 68h16" fill="none" stroke="#6b4a2b" stroke-width="5" />
        <path d="M20 34h20l-4 22H24z" fill="#e9c46a" />
        <circle cx="30" cy="20" r="10" fill="#e9c46a" />
        <path d="M66 68l10-18 10 18" fill="none" stroke="#6b4a2b" stroke-width="4" />
        <circle cx="76" cy="38" r="20" fill="#fbf9f4" />
        <circle cx="76" cy="38" r="12" fill="#e1122f" />
        <circle cx="76" cy="38" r="4" fill="#fbf9f4" />
        <path d="M58 22l16 15M58 22v8M58 22h8" fill="none" />
      </template>
      <!-- Le campement : deux tentes et un feu. -->
      <template v-else-if="kind === 'camp'">
        <path d="M4 66L30 22l26 44z" fill="#e1795a" />
        <path d="M30 40l-9 26h18z" fill="#3a2a24" />
        <path d="M54 66l22-36 20 36z" fill="#6a9fc9" />
        <path d="M76 46l-7 20h14z" fill="#24384a" />
        <path d="M40 72l22-6M62 72l-22-6" stroke="#6b4a2b" stroke-width="5" />
        <path d="M45 68q-3-10 6-16 0 6 4 6 1-6 5-7 4 11-2 17z" fill="#ff9f43" />
      </template>
      <!-- Le raid : un canot noir, de nuit, une lampe sourde à l'avant. -->
      <template v-else-if="kind === 'boat'">
        <path d="M70 30l-16-24h40z" fill="#ffd23f" opacity="0.35" stroke="none" transform="rotate(68 74 26)" />
        <path d="M40 44L24 16" stroke="#8a5a34" stroke-width="5" />
        <path d="M28 24l-10-16 9-5 7 17z" fill="#8a5a34" />
        <path d="M4 42q46 12 92-2l-12 24q-34 6-66 0z" fill="#2a2733" />
        <path d="M12 52q38 9 78-1" fill="none" stroke="#57505f" />
        <path d="M74 42V26" fill="none" />
        <path d="M68 14h12v14H68z" fill="#ffd23f" />
        <path d="M66 14h16M68 28h12M70 14q4-7 8 0" fill="none" />
        <path d="M0 68q8-6 16 0t16 0 16 0 16 0 16 0 16 0" fill="none" stroke="#dff1ff" />
      </template>
      <!-- Le ponton, et la barque qui ramène à terre. -->
      <template v-else>
        <path d="M16 46v24M40 46v24" stroke="#6b4a2b" stroke-width="6" />
        <path d="M4 38h46v10H4z" fill="#c98f55" />
        <path d="M16 38v10M28 38v10M40 38v10" fill="none" />
        <path d="M74 50V6" fill="none" />
        <path d="M76 8l20 16-20 12z" fill="#fbf9f4" />
        <path d="M72 12L58 34h14z" fill="#e1122f" />
        <path d="M52 50h46l-8 16H60z" fill="#8a5a34" />
        <path d="M44 42q6 8 12 9" fill="none" stroke-width="2" />
        <path d="M2 70q8-6 16 0t16 0 16 0 16 0 16 0 16 0" fill="none" stroke="#dff1ff" />
      </template>
    </g>
  </svg>
</template>

<style scoped>
.place-art {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}
/* deux signes de vie, lents, et rien d'autre ne bouge */
.wave {
  animation: wave 2.4s ease-in-out infinite;
}
.smoke {
  animation: smoke 3.2s ease-in-out infinite;
}
@keyframes wave {
  50% {
    opacity: 0.25;
  }
}
@keyframes smoke {
  50% {
    transform: translateY(-3px);
    opacity: 0.35;
  }
}
:global(html.reduce-motion .place-art *) {
  animation: none;
}
</style>
