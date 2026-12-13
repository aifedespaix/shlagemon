<script setup lang="ts">
import type { PlacedShip, ShotState } from '~/utils/battleship'
import { isSunk, shipCells } from '~/utils/battleship'

/**
 * Flotte restante d'un camp : un rang de pastilles par bateau, rouge une fois coulé.
 * Pour sa propre flotte (`detail`), chaque pastille touchée est aussi marquée.
 */
interface Props {
  ships: readonly PlacedShip[]
  shots: readonly ShotState[]
  /** Montre les touches de chaque bateau (sa flotte) au lieu du seul état coulé. */
  detail?: boolean
}

const props = withDefaults(defineProps<Props>(), { detail: false })
const { t } = useI18n()

const rows = computed(() => [...props.ships]
  .sort((a, b) => b.length - a.length || a.id - b.id)
  .map((ship) => {
    const sunk = isSunk(ship, props.shots)
    return {
      id: ship.id,
      sunk,
      pips: shipCells(ship).map(c => props.detail && props.shots[c] === 'hit'),
      label: t('components.minigame.battleship.Fleet.ship', { n: ship.length })
        + (sunk
          ? ` ${t('components.minigame.battleship.Fleet.sunk')}`
          : ''),
    }
  }))
const alive = computed(() => rows.value.filter(r => !r.sunk).length)
</script>

<template>
  <ul class="bs-fleet" :aria-label="t('components.minigame.battleship.Fleet.alive', { n: alive })">
    <li
      v-for="r in rows"
      :key="r.id"
      class="bs-fleet__row"
      :class="{ 'bs-fleet__row--sunk': r.sunk }"
      :aria-label="r.label"
    >
      <span
        v-for="(hit, i) in r.pips"
        :key="i"
        class="bs-fleet__pip"
        :class="{ 'bs-fleet__pip--hit': hit }"
      />
    </li>
  </ul>
</template>

<style scoped>
.bs-fleet {
  display: flex;
  flex-wrap: nowrap;
  gap: 0.3rem;
  margin: 0;
  padding: 0;
  list-style: none;
}
.bs-fleet__row {
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: 999px;
  background: rgb(100 116 139 / 0.18);
  transition: background-color 0.3s;
}
.bs-fleet__row--sunk {
  background: rgb(220 38 38 / 0.22);
}
.bs-fleet__pip {
  inline-size: 0.5rem;
  block-size: 0.5rem;
  border-radius: 50%;
  background: #64748b;
  transition:
    background-color 0.3s,
    transform 0.3s;
}
.bs-fleet__pip--hit {
  background: #ef4444;
}
.bs-fleet__row--sunk .bs-fleet__pip {
  background: #dc2626;
  transform: scale(0.8);
}
</style>
