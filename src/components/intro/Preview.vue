<script setup lang="ts">
/**
 * L'adresse `?cinematique=intro` rejoue la cinématique d'ouverture sur une
 * partie déjà commencée, sans toucher à la sauvegarde. Sans partie, elle se
 * joue d'elle-même.
 */
const gameState = useGameStateStore()
const show = ref(false)

// Lue après le montage : le prérendu ignore l'adresse.
onMounted(() => {
  show.value = gameState.hasPokemon
    && new URLSearchParams(window.location.search).get('cinematique') === 'intro'
})
</script>

<template>
  <IntroCinematic v-if="show" @done="show = false" />
</template>
