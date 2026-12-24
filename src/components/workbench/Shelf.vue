<script setup lang="ts">
import { formatCompact } from '~/utils/formatCompact'
import { byId, potionId, STATS, TIER_KEYS } from './shared'

/** L'étagère : tout le stock, une colonne par stat, une planche par palier. */
const props = defineProps<{
  /** Paliers affichés (0 : base, 2 : hyper). */
  tiers?: number[]
  /** Potion versée (contour plein) et potion produite (pointillé). */
  from?: string
  to?: string
  /** Pastille sur une case : « −3 », « +1 », « ×2 ». */
  tags?: Record<string, string>
  /** Potions déjà dans les tubes, retirées du stock affiché. */
  poured?: string[]
  disabled?: boolean
}>()
const emit = defineEmits<{ (e: 'pick', id: string, tier: number, stat: number): void }>()
const { t, locale } = useI18n()
const inventory = useInventoryStore()

const rows = computed(() => (props.tiers ?? [0, 1, 2]).map(tier => ({
  tier,
  cells: STATS.map((stat, index) => {
    const id = potionId(tier, stat)
    const n = (inventory.items[id] ?? 0) - (props.poured ?? []).filter(p => p === id).length
    return { id, index, n, item: byId[id] }
  }),
})))
</script>

<template>
  <div class="shelf">
    <span />
    <span v-for="stat in STATS" :key="stat" class="head" :class="byId[potionId(0, stat)].iconClass">
      {{ t(`stores.autoPotion.stat.${stat}`) }}
    </span>
    <template v-for="row in rows" :key="row.tier">
      <span class="tier">{{ t(`components.workbench.Bench.tiers.${TIER_KEYS[row.tier]}`) }}</span>
      <span v-for="cell in row.cells" :key="cell.id" class="plank">
        <button
          v-tooltip="t(cell.item.name)"
          type="button"
          class="cell"
          :class="{ from: cell.id === from, to: cell.id === to, empty: cell.n <= 0 }"
          :aria-label="`${t(cell.item.name)} : ${cell.n}`"
          :aria-pressed="cell.id === from"
          :data-potion="cell.id"
          :disabled="disabled"
          @click="emit('pick', cell.id, row.tier, cell.index)"
        >
          <span :class="[cell.item.icon, cell.item.iconClass]" class="icon" aria-hidden="true" />
          <span class="n">{{ formatCompact(cell.n, locale) }}</span>
          <em v-if="tags?.[cell.id]">{{ tags[cell.id] }}</em>
        </button>
      </span>
    </template>
  </div>
</template>

<style scoped>
.shelf {
  display: grid;
  flex: none;
  grid-template-columns: 2.5rem repeat(5, minmax(0, 1fr));
  align-items: center;
  column-gap: 0.25rem;
  border-radius: 0.85rem;
  background: var(--panel);
  padding: 0.3rem 0.4rem 0.4rem;
}
.head {
  overflow: hidden;
  font-size: 0.65rem;
  font-weight: 800;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tier {
  color: var(--soft);
  font-size: 0.65rem;
  font-weight: 700;
}
.plank {
  border-bottom: 4px solid var(--wood);
  padding: 0.1rem 0 1px;
}
.cell {
  position: relative;
  display: flex;
  width: 100%;
  height: 2.5rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 2px solid transparent;
  border-radius: 0.55rem;
  cursor: pointer;
}
.cell:disabled {
  cursor: default;
}
.cell.from {
  border-color: rgb(var(--brand-solid));
  background: var(--panel2);
}
.cell.to {
  border-color: rgb(var(--brand-solid));
  border-style: dashed;
}
.cell.empty .icon,
.cell.empty .n {
  opacity: 0.3;
}
.icon {
  font-size: 1.25rem;
}
.n {
  font-size: 0.7rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
em {
  position: absolute;
  top: 0;
  right: 0;
  border-radius: 0.35rem;
  background: rgb(var(--brand-solid));
  padding: 0 0.2rem;
  color: rgb(var(--brand-on));
  font-size: 0.6rem;
  font-style: normal;
  font-weight: 900;
}
@container lab (min-height: 560px) {
  .cell {
    height: 3rem;
  }
  .icon {
    font-size: 1.6rem;
  }
}
@container lab (min-height: 640px) and (min-width: 620px) {
  .cell {
    height: 4.5rem;
  }
  .icon {
    font-size: 2.4rem;
  }
  .head,
  .tier {
    font-size: 0.75rem;
  }
  .n {
    font-size: 0.85rem;
  }
}
@container lab (max-height: 500px) {
  .shelf {
    padding-block: 0.1rem 0.2rem;
  }
  .plank {
    border-bottom-width: 2px;
    padding: 0;
  }
  .cell {
    height: 2.1rem;
    border-width: 1px;
  }
  .icon {
    font-size: 1rem;
  }
  .n {
    font-size: 0.65rem;
  }
}
</style>
