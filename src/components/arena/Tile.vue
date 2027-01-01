<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { looksShiny } from '~/utils/shiny'

/**
 * Combattant en tuile basse (préparation sur écran étroit) : image, nom, niveau,
 * puis ses types à toucher. Ennemi : toucher la tuile ouvre sa fiche. Allié :
 * toucher la tuile le remplace (la glisser le déplace, géré par le parent).
 */
const props = defineProps<{
  mon: DexShlagemon
  side: 'player' | 'enemy'
}>()

const emit = defineEmits<{
  (e: 'change'): void
}>()

const { t } = useI18n()
const openInfo = useInfoAction(toRef(props, 'mon'), computed(() => props.side === 'player'))

function onTap() {
  if (props.side === 'enemy')
    openInfo()
  else
    emit('change')
}
</script>

<template>
  <div class="tile" :class="`is-${side}`">
    <button
      type="button"
      data-drag
      class="body"
      :aria-label="t(`components.arena.Tile.${side === 'enemy' ? 'info' : 'change'}`, { name: t(mon.base.name), level: mon.lvl })"
      @click="onTap"
    >
      <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="sprite" />
      <span class="name" :class="{ 'shiny-text': looksShiny(mon) }">{{ t(mon.base.name) }}</span>
      <span class="level">{{ t('components.arena.Tile.level', { n: mon.lvl }) }}</span>
      <span class="hint" :class="side === 'enemy' ? 'i-carbon-information' : 'i-carbon-repeat'" aria-hidden="true" />
    </button>
    <div class="types">
      <ShlagemonTypeIcon v-for="type in mon.base.types" :key="type.id" :value="type" size="lg" />
    </div>
  </div>
</template>

<style scoped>
.tile {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.body {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 0;
  padding: 4px 6px 6px;
  border-radius: 12px;
  border: 2px solid var(--edge);
  background: rgb(148 163 184 / 0.1);
  cursor: pointer;
}
.is-enemy {
  --edge: #ef4444;
}
.is-player {
  --edge: #3b82f6;
}
/* Hauteur réservée : la ligne ne saute pas quand l'image arrive. */
.sprite {
  height: 56px;
  max-width: 100%;
}
.name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 800;
}
.level {
  font-size: 11px;
  font-weight: 700;
  opacity: 0.7;
}
.hint {
  position: absolute;
  top: 6px;
  left: 6px;
  font-size: 15px;
  opacity: 0.55;
}
.types {
  display: flex;
  justify-content: center;
  gap: 10px;
  min-height: 32px;
}
.body:focus-visible {
  outline: 3px solid rgb(var(--brand-solid));
  outline-offset: 2px;
}
</style>
