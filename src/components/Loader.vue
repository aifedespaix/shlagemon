<script setup lang="ts">
/**
 * Écran de chargement plein cadre : logo, barre plate et petit texte qui change.
 * Styles dans styles/app-loader.css. Surface neutre (clair/sombre) alignée sur la barre système, couleur de la
 * palette réservée à la barre.
 */
const { t } = useI18n()

const TIP_KEYS = ['wake', 'scratch', 'dust', 'haggle'] as const

const tipIndex = ref(0)
const tip = computed(() => t(`components.Loader.tips.${TIP_KEYS[tipIndex.value]}`))

// Démarre au premier texte (même rendu serveur et client), puis fait défiler.
useIntervalFn(() => {
  tipIndex.value = (tipIndex.value + 1) % TIP_KEYS.length
}, 1800)
</script>

<template>
  <div class="app-loader" role="status" aria-live="polite">
    <img src="/logo.webp" class="app-loader__logo" alt="Shlagémon">
    <span class="app-loader__bar" aria-hidden="true"><i /></span>
    <p class="app-loader__tip">
      {{ tip }}
    </p>
  </div>
</template>
