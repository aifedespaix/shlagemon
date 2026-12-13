<script setup lang="ts">
import type { WearableItem } from '~/type/item'
import type { DexShlagemon } from '~/type/shlagemon'
import { multiExp as multiExpItem } from '~/data/items'
import { xpForLevel } from '~/utils/dexFactory'
import { implantTotal } from '~/utils/implants'

const _props = defineProps({
  mon: { type: Object as PropType<DexShlagemon>, required: true },
  isActive: { type: Boolean, default: false },
  isHighlighted: { type: Boolean, default: false },
  locked: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false },
  item: { type: Object as PropType<WearableItem | null>, default: null },
  showCheckbox: { type: Boolean, default: false },
  /** Pastilles de lignée et d'évolution (sélecteur du Multi-EXP uniquement). */
  showLineage: { type: Boolean, default: false },
})
const emit = defineEmits(['click', 'activate'])
const MAX_LEVEL = 100
const { t } = useI18n()
const { describe: describeActivity } = useShlagemonActivity()
const activityTip = computed(() => describeActivity(_props.mon)?.text ?? '')
const multiExpStore = useMultiExpStore()
/** Le Shlagémon partage l'XP via le Multi-EXP : affiché comme un objet équipé. */
const isMultiExp = computed(() => multiExpStore.unlocked && multiExpStore.isMember(_props.mon.id))
// Highlight newly captured Shlagémon until acknowledged
const shouldHighlight = computed(() => Boolean(_props.mon.isNew))
/** Implant levels bought at the Giga-Usine, shown as a small cog badge. */
const implants = computed(() => implantTotal(_props.mon.implants))

/** Progression d'XP vers le niveau suivant, 0–100 (barre pleine au niveau max, comme ailleurs). */
const xpPercent = computed(() => {
  const { lvl, xp } = _props.mon
  if (lvl >= MAX_LEVEL)
    return 100
  const max = xpForLevel(lvl)
  return max > 0
    ? Math.min(100, Math.max(0, (xp / max) * 100))
    : 0
})

const itemClass = computed(() => {
  const { isActive, isHighlighted, mon } = _props

  const conditions: [boolean, string][] = [
    [isActive, 'bg-sky-500/10 border-sky-500 ring-2 ring-sky-400'],
    [isHighlighted, 'bg-sky-400/10 border-sky-400 ring-2 ring-sky-300'],
    [mon.rarity === 100, 'border-yellow-500 bg-yellow-100/10 dark:bg-yellow-900/5'],
  ]

  return conditions.find(([cond]) => cond)?.[1] ?? ''
})
</script>

<template>
  <UiListItem
    v-tooltip="activityTip"
    class="dex-list-item relative gap-1"
    :class="itemClass"
    :active="isActive"
    :highlight="shouldHighlight"
    :disabled="locked || disabled"
    as="button"
    role="option"
    @click.stop="() => emit('click')"
    @contextmenu.stop.prevent="() => { if (!mon.busy) emit('activate') }"
    @keydown.enter.space.prevent="() => emit('click')"
  >
    <div
      v-if="mon.busy"
      class="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-gray-300/60 dark:bg-gray-700/60"
    >
      <UiHourglass :animated="true" class="text-gray-700 dark:text-gray-300" />
    </div>
    <!-- Fine barre d'XP tout en bas de la carte, sans valeurs (plate, comme celle des cartes de combat) -->
    <div
      class="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] overflow-hidden rounded-b-[7px] bg-violet-500/15"
      role="progressbar"
      :aria-label="t('components.shlagemon.ListItem.xp')"
      :aria-valuemin="0"
      :aria-valuemax="100"
      :aria-valuenow="Math.round(xpPercent)"
    >
      <div class="h-full bg-violet-500 dark:bg-violet-400" :style="{ width: `${xpPercent}%` }" />
    </div>
    <!-- Image Shlagemon, carré, prend toute la hauteur -->
    <template #left>
      <div class="relative h-10 w-10 flex flex-shrink-0 items-center justify-center">
        <ShlagemonImage
          :id="mon.base.id"
          :alt="t(mon.base.name)"
          :shiny="mon.isShiny"
          class="h-full w-full rounded object-contain"
        />
        <ShlagemonLineageDot :base-id="mon.base.id" class="pointer-events-auto absolute -bottom-0.5 -left-0.5" />
        <span
          v-if="mon.isShiny"
          class="pointer-events-none absolute left-0 top-0 animate-pulse select-none text-xs text-yellow-400"
          :aria-label="t('components.shlagemon.ListItem.shiny')"
        >
          <div class="i-carbon-star" />
        </span>
      </div>
    </template>
    <!-- Infos principales (toujours 2 lignes) -->
    <div class="min-w-0 flex flex-1 flex-col gap-1 leading-tight">
      <div class="flex items-center gap-0.5 truncate text-sm font-semibold">
        {{ t(mon.base.name) }}
        <span
          v-if="mon.rarity === 100"
          class="ml-0.5 text-amber-400"
          :aria-label="t('components.shlagemon.ListItem.legendary')"
        >
          <div class="i-carbon-crown inline-block align-middle text-base" />
        </span>
      </div>
      <div class="min-w-0 flex items-center gap-1 overflow-hidden">
        <MultiExpHints v-if="showLineage" :mon="mon" class="shrink-0 !flex-nowrap" />
        <ShlagemonType
          v-for="type in mon.base.types"
          :key="type.id"
          :value="type"
          size="xs"
          class="shrink-0"
          open-on-click
        />
      </div>
    </div>
    <!-- Colonne droite, compacte et alignée -->
    <template #right>
      <div class="h-full min-w-7 flex flex-col items-end justify-between gap-0.5">
        <div class="flex flex-1 items-start gap-0.5">
          <span
            v-if="implants"
            v-tooltip="t('components.shlagemon.ListItem.implants', { n: implants })"
            class="flex items-center text-[10px] text-sky-600 font-bold leading-none dark:text-sky-300"
            :aria-label="t('components.shlagemon.ListItem.implants', { n: implants })"
          >
            <span class="i-mdi:cog h-3 w-3" aria-hidden="true" />{{ implants }}
          </span>
          <span
            v-if="isMultiExp"
            v-tooltip="t(multiExpItem.name)"
            :class="[multiExpItem.icon, multiExpItem.iconClass]"
            class="h-4 w-4"
            role="img"
            :aria-label="t(multiExpItem.name)"
          />
          <InventoryWearableItemIcon
            v-if="item"
            :item="item!"
            class="h-4 w-4"
          />
        </div>
        <UiCheckBox
          v-if="showCheckbox"
          class="scale-85"
          :model-value="isActive"
          :disabled="locked || disabled"
          @update:model-value="() => { if (!mon.busy) emit('activate') }"
          @click.stop
        />
        <div class="flex-1 text-center text-[10px] text-gray-500 leading-none font-mono dark:text-gray-400">
          lvl <span class="font-bold">{{ mon.lvl }}</span>
        </div>
      </div>
    </template>
  </UiListItem>
</template>

<style scoped>
/*
 * Le navigateur saute le rendu (layout/paint) des lignes hors écran : sur un grand
 * Shlagédex, cela évite de recalculer des centaines de lignes invisibles.
 * `auto` mémorise la hauteur réelle une fois la ligne rendue.
 */
.dex-list-item {
  content-visibility: auto;
  contain-intrinsic-size: auto 3.5rem;
}
</style>
