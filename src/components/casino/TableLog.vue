<script setup lang="ts">
import type { TableTalk } from '~/composables/useTableTalk'

/** Historique des paroles et événements de la table, du plus récent au plus ancien. */
defineProps<{ log: TableTalk[] }>()
const { t } = useI18n()
</script>

<template>
  <ul v-if="log.length" class="flex flex-col gap-2">
    <li v-for="(l, i) in log" :key="`${l.at}-${i}`" class="flex items-start gap-2 text-sm">
      <span v-if="l.id" class="face"><CharacterImage :id="l.id" :alt="l.name" class="object-cover object-top" /></span>
      <span v-else class="face event"><span class="i-mdi:cards-playing-outline h-4 w-4" aria-hidden="true" /></span>
      <span class="min-w-0 flex-1">
        <b v-if="l.name" class="block text-xs">{{ l.name }}</b>
        {{ l.text }}
      </span>
    </li>
  </ul>
  <p v-else class="text-center text-sm opacity-70">
    {{ t('components.casino.TableLog.empty') }}
  </p>
</template>

<style scoped>
.face {
  display: flex;
  height: 2.2rem;
  width: 2.2rem;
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
