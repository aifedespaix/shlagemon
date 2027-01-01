<script setup lang="ts">
/** Dessin d'un lieu du Village F, dans le style plat des cinématiques. */
defineProps<{ kind: 'radio' | 'douane' | 'wall' | 'room' | 'boat' }>()
</script>

<template>
  <svg viewBox="0 0 100 76" class="place-art" aria-hidden="true">
    <ellipse cx="50" cy="69" rx="44" ry="6" fill="rgb(0 0 0 / 0.18)" />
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
        <path d="M6 31h42l-4-13H10z" fill="#f4f1ea" />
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
      <template v-else>
        <path d="M46 52V8" fill="none" />
        <path d="M48 10l30 14-30 12z" fill="#c2102c" />
        <path d="M8 50h84l-14 18H22z" fill="#8a5a34" />
        <path d="M14 58h72" fill="none" stroke="rgb(0 0 0 / 0.3)" />
        <path d="M2 68q8-6 16 0t16 0 16 0 16 0 16 0 16 0" fill="none" stroke="#dff1ff" />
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
.wave {
  animation: wave 1.8s ease-in-out infinite;
}
.smoke {
  animation: smoke 2.6s ease-in-out infinite;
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
