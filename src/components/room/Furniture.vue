<script setup lang="ts">
import { roomItem } from '~/data/roomSpots'

/**
 * Les meubles de la chambre, dessinés à plat : un trait sombre, des aplats et
 * une seule ombre par objet. Chaque dessin remplit la boîte de `roomSpots`.
 */
const props = defineProps<{
  id: string
  /** Meuble en service : allumé, occupé, en bulles. */
  on?: boolean
  /** Bouchées prises dans la pizza (0 à 3). */
  bites?: number
  reels?: string[]
}>()

const item = computed(() => roomItem(props.id))
const box = computed(() => item.value
  ? `0 0 ${item.value.w} ${item.value.h}`
  : '0 0 60 40')
/** La fenêtre montre l'heure qu'il est ; au prérendu, il fait jour. */
const darkOutside = ref(false)
onMounted(() => {
  const hour = new Date().getHours()
  darkOutside.value = hour < 7 || hour >= 20
})
/** Toucher la fenêtre passe du jour à la nuit. */
const night = computed(() => darkOutside.value !== !!props.on)
</script>

<template>
  <svg
    :viewBox="box"
    stroke="#2a1b14"
    stroke-width="2.5"
    stroke-linejoin="round"
    stroke-linecap="round"
    fill="none"
    aria-hidden="true"
  >
    <template v-if="id === 'bed'">
      <ellipse cx="90" cy="104" rx="84" ry="4" fill="#000" opacity=".18" stroke="none" />
      <!-- tête et pied de lit -->
      <path d="M4 104V16q0-10 12-10t12 10v88z" fill="#8a5232" />
      <path d="M10 30h12M10 44h12" stroke-width="2" opacity=".5" />
      <path d="M158 104V52q0-8 8-8t8 8v52z" fill="#8a5232" />
      <!-- sommier et matelas -->
      <path d="M28 78h130v16H28z" fill="#6d3f25" />
      <path d="M28 58h130v20H28z" fill="#f4efe0" />
      <path d="M40 66q6 5 14 1" stroke="#c9a94f" stroke-width="4" opacity=".55" />
      <!-- oreiller -->
      <path d="M30 58q-3-20 16-19 12-4 22 3 7 6 3 16z" fill="#fff" />
      <path d="M40 48q8-4 16 0" stroke-width="1.5" opacity=".4" />
      <!-- couette rapiécée -->
      <path d="M66 58q2-16 20-14 22-6 40 1 20-4 32 7v34q-8 5-18 0-12 7-24 0-13 7-26 0-12 6-24-3z" fill="#c2415c" />
      <path d="M66 58q24 9 46 3t46-9" />
      <path d="M92 66h18v16H92z" fill="#e9b949" stroke-width="2" />
      <path d="M96 66v16M106 66v16" stroke-width="1.2" stroke-dasharray="3 3" />
      <path d="M128 62l16 3-4 15-15-4z" fill="#3f8f8a" stroke-width="2" />
      <!-- chaussette qui traîne -->
      <path d="M120 96h9v5q9-1 9 4t-12 3q-6 0-6-6z" fill="#e8e4d8" stroke-width="2" />
      <path d="M121 98h7" stroke="#c2415c" />
      <g v-if="on" class="rise" fill="#fff" stroke-width="3" paint-order="stroke" style="font-weight: 800">
        <text x="56" y="34" style="font-size: 18px">Z</text>
        <text x="72" y="22" style="font-size: 14px">z</text>
        <text x="84" y="12" style="font-size: 11px">z</text>
      </g>
    </template>

    <template v-else-if="id === 'window'">
      <path d="M8 8h76v74H8z" :fill="night ? '#1f2a52' : '#9fd8ee'" />
      <template v-if="night">
        <path d="M62 20a12 12 0 1 0 10 18 10 10 0 0 1-10-18z" fill="#fde68a" stroke="none" />
        <path d="M22 22h.1M34 38h.1M24 58h.1M56 56h.1M70 66h.1M44 18h.1" stroke="#fff" stroke-width="3" />
      </template>
      <template v-else>
        <circle cx="64" cy="26" r="9" fill="#ffd34d" stroke="none" />
        <path d="M18 42q2-10 12-7 6-8 14 0 10 0 8 9H20z" fill="#fff" stroke="none" />
      </template>
      <path d="M8 66q14-12 28-3 14-14 30-2l18-6v27H8z" :fill="night ? '#14302a' : '#6fae5c'" stroke="none" />
      <path d="M8 8h76v74H8z" stroke="#8a5232" stroke-width="8" />
      <path d="M4 4h84v82H4z" />
      <path d="M46 8v74M8 45h76" stroke="#8a5232" stroke-width="4" />
      <path d="M2 82h88v8H2z" fill="#a9683f" />
    </template>

    <template v-else-if="id === 'poster'">
      <path d="M4 4h62v84H4z" fill="#ffe9a8" />
      <path d="M4 4h62v18H4z" fill="#c2415c" />
      <path d="M14 13h42" stroke="#fff" stroke-width="4" stroke-dasharray="7 4" />
      <path d="M19 58q-6-26 16-28t17 24q-3 17-17 17T19 58z" fill="#7fae54" />
      <circle cx="28" cy="47" r="5" fill="#fff" />
      <circle cx="43" cy="45" r="7" fill="#fff" />
      <path d="M29 48h.1M42 46h.1" stroke-width="4" />
      <path d="M27 60q9 7 18-1" />
      <path d="M32 63v5h5v-4" fill="#fff" stroke-width="1.5" />
      <path d="M16 79h38" stroke-width="4" />
      <path d="M-1 6l12-5 3 8-12 5zM59 1l12 5-3 8-12-5z" fill="#d9e4e8" stroke-width="1.5" opacity=".9" />
    </template>

    <template v-else-if="id === 'disco'">
      <path d="M26 0v12" />
      <path d="M20 10h12v6H20z" fill="#64748b" />
      <circle cx="26" cy="36" r="20" fill="#b7c3f5" />
      <path d="M7 30h38M7 42h38M26 16v40M26 16q-22 20 0 40M26 16q22 20 0 40" stroke-width="1.5" opacity=".55" />
      <path d="M13 28h7v6h-7zM28 43h7v6h-7z" fill="#fff" stroke="none" />
      <path d="M45 14v8M41 18h8M4 48v6M1 51h6" stroke="#fde047" />
    </template>

    <template v-else-if="id === 'plant'">
      <ellipse cx="29" cy="95" rx="22" ry="3" fill="#000" opacity=".18" stroke="none" />
      <path d="M21 66V18q0-14 9-14t9 14v12h3V24q0-6 5-6t5 6v10q0 10-13 11v21z" fill="#4e9a4a" />
      <path d="M21 54q-15 0-15-13V30q0-5 5-5t5 5v9q0 4 5 4z" fill="#4e9a4a" />
      <path d="M26 14v46M34 16v44" stroke-width="1.5" opacity=".4" />
      <path d="M24 4q2-5 8-3 4 3 0 6-6 2-8-3z" fill="#f472b6" stroke-width="2" />
      <path d="M13 68h33l-5 27H18z" fill="#d97745" />
      <path d="M10 62h39v9H10z" fill="#e8915c" />
    </template>

    <template v-else-if="id === 'pizza'">
      <path d="M2 27q27 6 54 0" stroke="#000" opacity=".18" stroke-width="4" />
      <template v-if="!bites">
        <path d="M4 22L44 4q12 7 10 20z" fill="#ffd25a" />
      </template>
      <path v-else-if="bites === 1" d="M18 22q6-2 3-7l3-6L44 4q12 7 10 20z" fill="#ffd25a" />
      <path v-else-if="bites === 2" d="M33 23q7-3 2-8t0-7l9-4q12 7 10 20z" fill="#ffd25a" />
      <path v-else d="M12 25h.1M24 22h.1M34 26h.1M44 23h.1" stroke="#c98434" stroke-width="5" />
      <template v-if="(bites ?? 0) < 3">
        <path d="M44 4q12 7 10 20" stroke="#c98434" stroke-width="7" />
        <circle cx="42" cy="22" r="2.5" fill="#4e9a4a" stroke="none" />
        <circle v-if="(bites ?? 0) < 2" cx="39" cy="14" r="4.5" fill="#c0392b" stroke-width="1.5" />
        <circle v-if="!bites" cx="24" cy="18" r="4" fill="#c0392b" stroke-width="1.5" />
      </template>
    </template>

    <template v-else-if="id === 'toilet'">
      <ellipse cx="34" cy="82" rx="28" ry="3.5" fill="#000" opacity=".18" stroke="none" />
      <path d="M10 6h34v36H10z" fill="#f5f7f8" />
      <path d="M7 3h40v8H7z" fill="#fff" />
      <path d="M34 18h6" stroke="#d9a441" stroke-width="4" />
      <path d="M8 42h54q0 20-20 26l4 14H18l3-16Q8 58 8 42z" fill="#f5f7f8" />
      <path d="M8 40h54v7H8z" fill="#e0b85a" />
      <path d="M50 30q6-6 2-12M58 32q6-7 3-14" stroke="#7fae54" stroke-width="2" />
    </template>

    <template v-else-if="id === 'lavalamp'">
      <ellipse cx="19" cy="79" rx="17" ry="3" fill="#000" opacity=".18" stroke="none" />
      <ellipse v-if="on" class="glow" cx="19" cy="36" rx="19" ry="30" fill="#ff7ac6" stroke="none" />
      <path d="M12 14h14l7 44H5z" :fill="on ? '#5b2a86' : '#3b2a4d'" />
      <g :class="{ blobs: on }" :fill="on ? '#ff7ac6' : '#7d5a73'" stroke="none">
        <path d="M13 28q8-6 11 3t-6 8q-8-2-5-11z" />
        <circle cx="23" cy="20" r="2.5" />
      </g>
      <path d="M10 50q4-7 10-2t9 8H9z" :fill="on ? '#ff7ac6' : '#7d5a73'" stroke="none" />
      <path d="M13 4h12l1 10H12z" fill="#c9ced6" />
      <path d="M5 58h28L27 68l7 10H4l7-10z" fill="#c9ced6" />
    </template>

    <template v-else-if="id === 'slot'">
      <ellipse cx="33" cy="119" rx="30" ry="3" fill="#000" opacity=".18" stroke="none" />
      <path d="M6 118V26q0-22 26-22t26 22v92z" fill="#c0392b" />
      <path d="M12 26q4-16 20-16t20 16z" fill="#ffd34d" />
      <path d="M11 34h42v30H11z" fill="#2a1b14" />
      <path d="M14 38h11v22H14zM27 38h11v22H27zM40 38h10v22H40z" fill="#fff" stroke="none" />
      <text v-for="(symbol, i) in reels" :key="i" :x="[19.5, 32.5, 45][i]" y="54" text-anchor="middle" style="font-size: 13px; font-weight: 800" fill="#c0392b" stroke="none">{{ symbol }}</text>
      <path d="M11 72h42v12H11z" fill="#8f2a20" />
      <path d="M18 94h28v12H18z" fill="#2a1b14" />
      <path d="M24 98h.1M32 100h.1M39 97h.1" stroke="#ffd34d" stroke-width="5" />
      <path d="M58 66h5V40" stroke-width="4" />
      <circle cx="63" cy="36" r="6" fill="#ffd34d" />
    </template>

    <template v-else-if="id === 'jacuzzi'">
      <ellipse cx="71" cy="72" rx="68" ry="4" fill="#000" opacity=".18" stroke="none" />
      <path d="M6 30h130l-8 34q-2 8-12 8H26q-10 0-12-8z" fill="#a9683f" />
      <path d="M30 34l4 36M58 34v38M86 34v38M112 34l-4 36" stroke-width="1.5" opacity=".5" />
      <ellipse cx="71" cy="30" rx="69" ry="13" fill="#eef2f4" />
      <ellipse cx="71" cy="30" rx="58" ry="8" fill="#4fc3dc" />
      <circle cx="42" cy="27" r="6" fill="#fff" stroke-width="1.5" />
      <circle cx="52" cy="31" r="4" fill="#fff" stroke-width="1.5" />
      <circle cx="96" cy="28" r="5" fill="#fff" stroke-width="1.5" />
      <!-- canard -->
      <path d="M66 30q-3-9 7-9 0-10 9-9 7 1 6 8l6 2-7 2q4 8-9 8t-12-2z" fill="#ffd34d" stroke-width="2" />
      <path d="M83 16h.1" stroke-width="3.5" />
      <path d="M30 14q-5-5 0-10M110 14q5-5 0-10" stroke="#8fd3e2" stroke-width="2" />
      <g v-if="on" class="rise" fill="#fff" stroke="#4fc3dc" stroke-width="1.5">
        <circle cx="28" cy="22" r="5" />
        <circle cx="56" cy="14" r="4" />
        <circle cx="104" cy="18" r="6" />
        <circle cx="120" cy="26" r="3.5" />
      </g>
    </template>

    <template v-else-if="id === 'crown'">
      <path d="M6 34L3 8l14 11L30 3l13 16L57 8l-3 26z" fill="#ffd34d" />
      <path d="M20 26h.1M30 24h.1M40 26h.1" stroke="#c0392b" stroke-width="5" />
    </template>
  </svg>
</template>

<style scoped>
.rise {
  animation: rise 1.6s ease-in-out infinite;
}
.blobs {
  animation: blobs 2.6s ease-in-out infinite alternate;
}
.glow {
  opacity: 0.35;
}
@keyframes rise {
  0% {
    transform: translateY(5px);
    opacity: 0;
  }
  40% {
    opacity: 1;
  }
  100% {
    transform: translateY(-7px);
    opacity: 0;
  }
}
@keyframes blobs {
  to {
    transform: translateY(13px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .rise,
  .blobs {
    animation: none;
  }
}
:global(html.reduce-motion .rise),
:global(html.reduce-motion .blobs) {
  animation: none;
}
</style>
