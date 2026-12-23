<script setup lang="ts">
import type { LootTierId } from '~/type/lootbox'

/** Un gain affiché dans le coin de l'écran. */
export interface LaboratoryLootEntry {
  id: number
  kind: 'title' | 'sp' | 'box' | 'master'
  label: string
  /** Un gain qui porte la même étiquette remplace le précédent au lieu de s'empiler. */
  group?: string
  tier?: LootTierId
}

/**
 * Butin du champ de bataille : chaque gain claque dans le coin en bas à droite,
 * l'un après l'autre, puis repart hors champ. Jamais au milieu de la visée.
 */
defineProps<{ entries: LaboratoryLootEntry[] }>()
</script>

<template>
  <TransitionGroup
    name="loot"
    tag="ul"
    class="loot-feed pointer-events-none absolute right-0 z-20 flex flex-col items-end gap-1.5 overflow-hidden py-1 pl-8"
    role="status"
  >
    <li
      v-for="entry in entries"
      :key="entry.id"
      class="loot-plate relative flex items-center gap-2.5 overflow-hidden py-1.5 pl-6 pr-4 text-white"
      :class="[`is-${entry.kind}`, entry.tier ? `tier-${entry.tier}` : '']"
    >
      <span class="loot-edge absolute inset-y-0 right-0 w-1" aria-hidden="true" />
      <span class="loot-sweep absolute inset-0" aria-hidden="true" />
      <span v-if="entry.kind === 'box' && entry.tier" class="loot-icon w-10 shrink-0">
        <LootboxBox :tier="entry.tier" />
      </span>
      <img v-else-if="entry.kind === 'master'" src="/items/shlageball/shlageball.webp" alt="" class="loot-icon h-8 w-8 shrink-0 object-contain">
      <span v-else-if="entry.kind === 'sp'" class="loot-icon i-game-icons:cut-diamond h-6 w-6 shrink-0" aria-hidden="true" />
      <span class="loot-label whitespace-nowrap font-black leading-tight tabular-nums">{{ entry.label }}</span>
    </li>
  </TransitionGroup>
</template>

<style scoped>
.loot-feed {
  /* Au-dessus du combo, qui occupe le coin gauche sur un écran étroit. */
  bottom: calc(var(--cockpit-clear, 5rem) + 4rem);
}
@container (min-width: 92rem) {
  .loot-feed {
    bottom: 1.25rem;
  }
}
.loot-plate {
  --accent: #67e8f9;
  background: rgb(2 6 23 / 0.86);
  clip-path: polygon(14px 0, 100% 0, 100% 100%, 0 100%);
  font-size: 0.95rem;
}
.is-title {
  --accent: #fcd34d;
  background: #fcd34d;
  color: #1c1003;
  font-size: 0.75rem;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}
.is-master {
  --accent: #e879f9;
  font-size: 1.15rem;
}
.tier-rare {
  --accent: #60a5fa;
}
.tier-epic {
  --accent: #c084fc;
}
.tier-legendary {
  --accent: #fbbf24;
}
.loot-edge {
  background: var(--accent);
}
.loot-plate:not(.is-title) .loot-label,
.is-sp .loot-icon {
  color: color-mix(in srgb, var(--accent) 55%, white);
}
/* Reflet qui traverse la plaque à son arrivée. */
.loot-sweep {
  background: linear-gradient(100deg, transparent 30%, rgb(255 255 255 / 0.75) 50%, transparent 70%);
  transform: translateX(-110%);
  animation: loot-sweep 480ms 160ms ease-out;
}
.loot-icon {
  animation: loot-icon 420ms 90ms cubic-bezier(0.2, 1.9, 0.4, 1) both;
}
.loot-enter-active {
  animation: loot-in 340ms cubic-bezier(0.16, 1.4, 0.3, 1);
}
.loot-leave-active {
  animation: loot-out 260ms cubic-bezier(0.6, 0, 0.9, 0.4) forwards;
}
.loot-move {
  transition: transform 220ms ease-out;
}
@keyframes loot-in {
  0% {
    transform: translateX(110%) scale(1.25);
    filter: brightness(4);
  }
  55% {
    transform: translateX(-10px) scale(1.04);
    filter: brightness(2);
  }
  100% {
    transform: none;
    filter: none;
  }
}
@keyframes loot-out {
  to {
    transform: translateX(115%);
    opacity: 0.4;
  }
}
@keyframes loot-sweep {
  to {
    transform: translateX(110%);
  }
}
@keyframes loot-icon {
  from {
    transform: scale(0) rotate(-50deg);
  }
  to {
    transform: none;
  }
}
html.reduce-motion .loot-enter-active,
html.reduce-motion .loot-leave-active,
html.reduce-motion .loot-icon,
html.reduce-motion .loot-sweep {
  animation-duration: 1ms;
  animation-delay: 0ms;
}
</style>
