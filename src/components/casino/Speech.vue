<script setup lang="ts">
import type { TableTalk } from '~/composables/useTableTalk'

/**
 * Bulle de la table : le portrait de celui qui parle, son nom et sa réplique en gros.
 * Elle reste jusqu'à la parole suivante.
 * La hauteur est réservée pour que rien ne saute quand le texte change.
 */
defineProps<{ talk: TableTalk | null }>()
const { t } = useI18n()
</script>

<template>
  <div class="speech">
    <template v-if="talk">
      <span v-if="talk.id" class="face"><CharacterImage :id="talk.id" :alt="talk.name" class="object-cover object-top" /></span>
      <span v-else class="face event"><span class="i-mdi:cards-playing-outline h-5 w-5" aria-hidden="true" /></span>
      <span class="min-w-0 flex-1 text-left" role="status" aria-live="polite">
        <b v-if="talk.name" class="block text-xs">{{ talk.name }}</b>
        <span class="block text-sm leading-snug">{{ talk.text }}</span>
      </span>
    </template>
    <span v-else class="w-full text-center text-xs opacity-70">{{ t('components.casino.Speech.empty') }}</span>
  </div>
</template>

<style scoped>
.speech {
  display: flex;
  min-height: 3.7rem;
  width: 100%;
  align-items: center;
  gap: 0.6rem;
  border-radius: 0.9rem;
  background: #fff7d6;
  padding: 0.4rem 0.6rem;
  color: #3a2c00;
}
.face {
  display: flex;
  height: 2.7rem;
  width: 2.7rem;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 2px solid #d4a017;
  border-radius: 9999px;
  background: #0b4a31;
}
.face.event {
  background: #d4a017;
  color: #2b2100;
}
</style>
