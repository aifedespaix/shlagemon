<script setup lang="ts">
/**
 * Le décor de la douane, par couches : ciel, collines et grillage s'étirent, la
 * guérite et la barrière gardent leurs proportions. Rien n'est donc rogné, quel
 * que soit l'écran. La barrière passe devant le voyageur (fente par défaut).
 */
defineProps<{ state?: 'yes' | 'no' }>()
</script>

<template>
  <div class="border-post" :class="state && `border-post--${state}`">
    <i class="moon" />
    <svg class="hills" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
      <path class="hill hill--far" d="M0 22Q14 4 30 16T58 12T82 18T100 8V40H0z" />
      <path class="hill" d="M0 30Q18 16 38 27T74 24T100 20V40H0z" />
    </svg>
    <i class="fence" />
    <i class="road" />
    <svg class="booth" viewBox="0 0 130 190" aria-hidden="true">
      <g stroke="#15131c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
        <path d="M30 34V6M30 8h30l-7 8 7 8H30" fill="#e1122f" />
        <path d="M14 188V58h96v130z" fill="#5b8fb9" />
        <path d="M14 150h96v38H14z" fill="#3f6f99" />
        <path d="M4 60h116l-14-26H18z" fill="#fbf9f4" />
        <path d="M33 34l-8 26M61 34v26M89 34l8 26" fill="none" stroke="#e1122f" stroke-width="9" stroke-linecap="butt" />
        <path d="M4 60h116l-14-26H18z" fill="none" />
        <path d="M26 74h72v52H26z" class="booth__glass" />
        <path d="M34 84l14-10M34 98l34-24" stroke="#fbf9f4" stroke-width="2" opacity="0.45" />
        <path d="M20 126h84v9H20z" fill="#8a5a34" />
        <circle cx="62" cy="168" r="9" fill="#ffd23f" />
      </g>
    </svg>
    <slot />
    <svg class="barrier" viewBox="0 0 200 150" aria-hidden="true">
      <g stroke="#15131c" stroke-width="3" stroke-linejoin="round">
        <path d="M174 152V44h10v108z" fill="#d8d2c0" />
        <rect x="165" y="2" width="28" height="52" rx="6" fill="#26222f" />
        <circle cx="179" cy="16" r="8" class="lamp lamp--red" />
        <circle cx="179" cy="40" r="8" class="lamp lamp--green" />
        <g class="arm">
          <path d="M179 96H8v15h171z" fill="#fbf9f4" />
          <path d="M28 97.5l-9 12M60 97.5l-9 12M92 97.5l-9 12M124 97.5l-9 12M156 97.5l-9 12" stroke="#e1122f" stroke-width="10" />
          <path d="M179 96H8v15h171z" fill="none" />
        </g>
        <path d="M166 90h26v64h-26z" fill="#ffd23f" />
        <path d="M166 142l26-26M166 120l26-26" stroke-width="7" />
        <path d="M166 90h26v64h-26z" fill="none" />
      </g>
    </svg>
  </div>
</template>

<style scoped>
.border-post {
  --sky: #f3b26b;
  --moon: #fbe7b2;
  --far: #b98a5e;
  --hill: #7a8f5a;
  --road: #5d5768;
  --glass: #1d2b3a;
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: var(--sky);
}
:global(html.dark .border-post) {
  --sky: #232a52;
  --moon: #f4f1ea;
  --far: #2f3a66;
  --hill: #25483a;
  --road: #37323f;
  --glass: #ffd23f;
}
.moon {
  position: absolute;
  top: 24%;
  left: 34%;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 50%;
  background: var(--moon);
}
.hills {
  position: absolute;
  right: 0;
  bottom: 20%;
  left: 0;
  width: 100%;
  height: 45%;
}
.hill {
  fill: var(--hill);
}
.hill--far {
  fill: var(--far);
}
.fence {
  position: absolute;
  right: 0;
  bottom: 24%;
  left: 0;
  height: 2.75rem;
  background:
    linear-gradient(#15131c, #15131c) 0 15% / 100% 2px no-repeat,
    linear-gradient(#15131c, #15131c) 0 50% / 100% 2px no-repeat,
    repeating-linear-gradient(90deg, #15131c 0 4px, transparent 4px 3.5rem);
  opacity: 0.75;
}
.road {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 25%;
  border-top: 3px solid #15131c;
  background: var(--road);
}
.road::after {
  content: '';
  position: absolute;
  top: 34%;
  right: 0;
  left: 0;
  height: 4px;
  background: repeating-linear-gradient(90deg, #fbf9f4 0 1.75rem, transparent 1.75rem 3.25rem);
  opacity: 0.8;
}
.booth {
  position: absolute;
  bottom: 17%;
  left: var(--booth-x, -3%);
  height: 58%;
  max-width: 46%;
}
.booth__glass {
  fill: var(--glass);
}
.barrier {
  position: absolute;
  bottom: calc(var(--floor, 0rem) - var(--barrier-dip, 0rem));
  left: 0;
  z-index: 3;
  width: var(--barrier-w, 50%);
  max-height: 62%;
  overflow: visible;
  pointer-events: none;
}
.arm {
  transform-origin: 179px 103px;
  transition: transform 0.38s cubic-bezier(0.3, 1.2, 0.5, 1) 0.3s;
}
.border-post--yes .arm {
  transform: rotate(78deg);
}
.lamp--red {
  fill: #5a2530;
}
.lamp--green {
  fill: #1f4a32;
}
.border-post--no .lamp--red {
  fill: #ff4d5e;
}
.border-post--yes .lamp--green {
  fill: #3ee88a;
}
.lamp {
  transition: fill 0.05s linear 0.2s;
}
:global(html.reduce-motion .border-post .arm),
:global(html.reduce-motion .border-post .lamp) {
  transition: none !important;
}
</style>
