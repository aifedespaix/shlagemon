<script setup lang="ts">
import type { DexSort } from '~/stores/dexFilter'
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
  /** Présentation : ligne (liste) ou tuile (grille). */
  layout: { type: String as PropType<'list' | 'grid'>, default: 'list' },
  /** Tri actif : la valeur sous le niveau en dépend (rareté par défaut). */
  sortBy: { type: String as PropType<DexSort>, default: 'level' },
})
const emit = defineEmits(['click', 'activate'])
const MAX_LEVEL = computed(() => useAnomalyStore().maxLevel)
const { t, locale } = useI18n()
const { describe: describeActivity } = useShlagemonActivity()
const activity = computed(() => _props.mon.busy
  ? describeActivity(_props.mon)
  : null)
const activityTip = computed(() => activity.value?.text ?? '')
const multiExpStore = useMultiExpStore()
/** Le Shlagémon partage l'XP via le Multi-EXP : affiché comme un objet équipé. */
const isMultiExp = computed(() => multiExpStore.unlocked && multiExpStore.isMember(_props.mon.id))
// Highlight newly captured Shlagémon until acknowledged
const shouldHighlight = computed(() => Boolean(_props.mon.isNew))
/** Implant levels bought at the Giga-Usine, shown as a small cog badge. */
const implants = computed(() => implantTotal(_props.mon.implants))
const isLegendary = computed(() => _props.mon.rarity >= 100)

/** Progression d'XP vers le niveau suivant, 0–100 (barre pleine au niveau max, comme ailleurs). */
const xpPercent = computed(() => {
  const { lvl, xp } = _props.mon
  if (lvl >= MAX_LEVEL.value)
    return 100
  const max = xpForLevel(lvl)
  return max > 0
    ? Math.min(100, Math.max(0, (xp / max) * 100))
    : 0
})

/** Couleur de la pastille de rareté, par palier (mêmes paliers que ShlagemonRarity). */
const rarityClass = computed(() => {
  const r = _props.mon.rarity
  if (r < 10)
    return 'bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-100'
  if (r < 50)
    return 'bg-blue-200 text-blue-900 dark:bg-blue-800 dark:text-blue-100'
  if (r < 75)
    return 'bg-purple-200 text-purple-900 dark:bg-purple-800 dark:text-purple-100'
  if (r < 90)
    return 'bg-emerald-200 text-emerald-900 dark:bg-emerald-800 dark:text-emerald-100'
  return 'bg-yellow-200 text-yellow-900 dark:bg-yellow-700 dark:text-yellow-50'
})

/** Valeur secondaire : suit le tri actif, sinon la rareté. */
const metric = computed<{ kind: 'rarity' | 'text', text: string }>(() => {
  const { mon } = _props
  const k = 'components.shlagemon.ListItem'
  switch (_props.sortBy) {
    case 'attack':
      return { kind: 'text', text: `${t(`${k}.attack`)} ${mon.attack}` }
    case 'defense':
      return { kind: 'text', text: `${t(`${k}.defense`)} ${mon.defense}` }
    case 'count':
      return { kind: 'text', text: `×${mon.captureCount}` }
    case 'date': {
      const d = new Date(mon.captureDate)
      return Number.isNaN(d.getTime())
        ? {
            kind: 'rarity',
            text: String(mon.rarity),
          }
        : {
            kind: 'text',
            text: d.toLocaleDateString(locale.value, { day: 'numeric', month: 'short' }),
          }
    }
    default:
      return {
        kind: 'rarity',
        text: String(mon.rarity),
      }
  }
})

const itemClass = computed(() => {
  const { isActive, isHighlighted } = _props

  const conditions: [boolean, string][] = [
    [isActive, 'bg-sky-500/10 border-sky-500 ring-2 ring-sky-400'],
    [isHighlighted, 'bg-sky-400/10 border-sky-400 ring-2 ring-sky-300'],
    [isLegendary.value, 'border-amber-500 bg-gradient-to-r from-amber-500/15 to-transparent'],
  ]

  return conditions.find(([cond]) => cond)?.[1] ?? 'border-gray-300 dark:border-gray-700'
})

function onActivate() {
  if (!_props.mon.busy)
    emit('activate')
}
</script>

<template>
  <!-- LISTE : une ligne par Shlagémon -->
  <UiListItem
    v-if="layout === 'list'"
    v-tooltip="activityTip"
    class="dex-list-item relative gap-1 !px-2.5 !pb-3.5 !pt-2"
    :class="itemClass"
    :active="isActive"
    :highlight="shouldHighlight"
    :disabled="locked || disabled"
    as="button"
    role="option"
    @click.stop="() => emit('click')"
    @contextmenu.stop.prevent="onActivate"
    @keydown.enter.space.prevent="() => emit('click')"
  >
    <!-- Barre d'XP plate, en retrait des bordures pour ne pas se confondre avec elles -->
    <div
      class="pointer-events-none absolute bottom-1.5 left-2.5 right-2.5 h-1 overflow-hidden rounded-full bg-violet-500/20 dark:bg-white/15"
      role="progressbar"
      :aria-label="t('components.shlagemon.ListItem.xp')"
      :aria-valuemin="0"
      :aria-valuemax="100"
      :aria-valuenow="Math.round(xpPercent)"
    >
      <div class="h-full rounded-full bg-violet-500 dark:bg-violet-400" :style="{ width: `${xpPercent}%` }" />
    </div>
    <template #left>
      <div class="relative mr-1 h-12 w-12 flex flex-shrink-0 items-center justify-center rounded-lg bg-slate-100 p-0.5 dark:bg-white/5">
        <ShlagemonImage
          :id="mon.base.id"
          :alt="t(mon.base.name)"
          :shiny="mon.isShiny"
          class="h-full w-full rounded object-contain transition-opacity"
          :class="{ 'opacity-50': mon.busy }"
        />
        <ShlagemonLineageDot :base-id="mon.base.id" class="pointer-events-auto absolute -bottom-0.5 -left-0.5" />
        <span
          v-if="mon.isShiny"
          class="pointer-events-none absolute left-0 top-0 select-none text-sm text-yellow-400 drop-shadow"
          :aria-label="t('components.shlagemon.ListItem.shiny')"
        >
          <div class="i-carbon-star-filled" />
        </span>
      </div>
    </template>
    <div class="min-w-0 flex flex-1 flex-col gap-1 leading-tight">
      <div class="flex items-center gap-1 text-[15px] font-semibold">
        <span class="truncate">{{ t(mon.base.name) }}</span>
        <span
          v-if="mon.isNew"
          class="shrink-0 rounded bg-brand px-1 text-[9px] text-brand-on font-extrabold leading-4 tracking-wide uppercase"
        >{{ t('components.shlagemon.ListItem.new') }}</span>
        <span
          v-if="isLegendary"
          class="text-amber-500 dark:text-amber-400"
          :aria-label="t('components.shlagemon.ListItem.legendary')"
        >
          <div class="i-carbon-crown inline-block align-middle text-base" />
        </span>
        <span
          v-if="mon.rarityFollowsLevel"
          v-tooltip="t('components.shlagemon.ListItem.odorElixir')"
          class="shrink-0 text-emerald-600 dark:text-emerald-400"
          :aria-label="t('components.shlagemon.ListItem.odorElixirLabel')"
        >
          <div class="i-carbon-chemistry inline-block align-middle text-base" />
        </span>
      </div>
      <!-- Occupé : une ligne de statut à la place des types (le détail reste lisible) -->
      <div
        v-if="mon.busy"
        class="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300"
      >
        <UiHourglass :animated="true" class="h-3.5 w-3.5 shrink-0" />
        <span class="truncate">{{ activity?.title ?? t('components.shlagemon.ListItem.busy') }}</span>
        <b v-if="activity?.detail" class="shrink-0 text-brand-ink">{{ activity.detail }}</b>
      </div>
      <div v-else class="min-w-0 flex items-center gap-1 overflow-hidden">
        <MultiExpHints v-if="showLineage" :mon="mon" class="shrink-0 !flex-nowrap" />
        <ShlagemonTypeIcon
          v-for="type in mon.base.types"
          :key="type.id"
          :value="type"
        />
        <!-- Équipement, Multi-EXP, implants : à la suite des types -->
        <span
          v-if="item || isMultiExp || implants"
          class="ml-0.5 flex shrink-0 items-center gap-1"
        >
          <InventoryWearableItemIcon v-if="item" :item="item!" class="h-4 w-4" />
          <span
            v-if="isMultiExp"
            v-tooltip="t(multiExpItem.name)"
            :class="[multiExpItem.icon, multiExpItem.iconClass]"
            class="h-4 w-4"
            role="img"
            :aria-label="t(multiExpItem.name)"
          />
          <span
            v-if="implants"
            v-tooltip="t('components.shlagemon.ListItem.implants', { n: implants })"
            class="flex items-center text-[11px] text-sky-600 font-bold leading-none dark:text-sky-300"
            :aria-label="t('components.shlagemon.ListItem.implants', { n: implants })"
          >
            <span class="i-mdi:cog h-3.5 w-3.5" aria-hidden="true" />{{ implants }}
          </span>
        </span>
      </div>
    </div>
    <template #right>
      <div class="ml-1 flex items-center gap-2">
        <UiCheckBox
          v-if="showCheckbox"
          class="scale-90"
          :model-value="isActive"
          :disabled="locked || disabled"
          @update:model-value="onActivate"
          @click.stop
        />
        <div class="flex flex-col items-end gap-1">
          <div class="text-[17px] font-extrabold leading-none">
            <span class="mr-0.5 text-[10px] text-gray-500 font-bold uppercase dark:text-gray-400">{{ t('components.shlagemon.ListItem.levelShort') }}</span>{{ mon.lvl }}
          </div>
          <span
            v-if="metric.kind === 'rarity'"
            class="rounded-full px-2 text-[11px] font-extrabold leading-4 tabular-nums"
            :class="rarityClass"
            :aria-label="`${t('components.shlagemon.ListItem.rarity')} ${mon.rarity}`"
          >{{ mon.rarity }}</span>
          <span v-else class="text-[11px] text-gray-500 font-semibold leading-4 tabular-nums dark:text-gray-400">{{ metric.text }}</span>
        </div>
      </div>
    </template>
  </UiListItem>

  <!-- GRILLE : une tuile par Shlagémon -->
  <button
    v-else
    v-tooltip="activityTip"
    type="button"
    role="option"
    :aria-selected="isActive"
    :aria-disabled="locked || disabled || undefined"
    :tabindex="locked || disabled ? -1 : 0"
    class="dex-grid-item relative min-w-0 flex flex-col items-stretch gap-1 border rounded-lg bg-white px-2 pb-3.5 pt-2 text-center shadow-sm outline-none transition-all duration-150 active:scale-100 hover:scale-[1.02] dark:bg-gray-900/70 hover:shadow-lg focus-visible:ring-2 focus-visible:ring-brand-400"
    :class="[
      locked || disabled ? `${mon.busy ? '' : 'pointer-events-none'} opacity-50 saturate-0` : '',
      itemClass,
      shouldHighlight ? 'animate-highlight' : '',
    ]"
    @click.stop="() => emit('click')"
    @contextmenu.stop.prevent="onActivate"
    @keydown.enter.space.prevent="() => emit('click')"
  >
    <div class="relative aspect-square w-full flex items-center justify-center rounded-lg bg-slate-100 p-1 dark:bg-white/5">
      <ShlagemonImage
        :id="mon.base.id"
        :alt="t(mon.base.name)"
        :shiny="mon.isShiny"
        class="h-full w-full object-contain transition-opacity"
        :class="{ 'opacity-50': mon.busy }"
      />
      <span class="pointer-events-none absolute left-1 top-1 border border-gray-300 rounded-md bg-white px-1.5 text-[11px] font-extrabold leading-4 dark:border-gray-700 dark:bg-gray-900">
        {{ t('components.shlagemon.ListItem.levelShort') }} {{ mon.lvl }}
      </span>
      <span class="absolute right-1 top-1 flex items-center gap-1">
        <UiCheckBox
          v-if="showCheckbox"
          class="scale-90"
          :model-value="isActive"
          :disabled="locked || disabled"
          @update:model-value="onActivate"
          @click.stop
        />
        <span
          v-if="mon.isShiny"
          class="rounded-md bg-white px-0.5 text-sm text-yellow-500 leading-4 dark:bg-gray-900"
          :aria-label="t('components.shlagemon.ListItem.shiny')"
        >
          <div class="i-carbon-star-filled" />
        </span>
        <span v-if="isLegendary" class="rounded-md bg-white px-0.5 text-sm text-amber-500 leading-4 dark:bg-gray-900" :aria-label="t('components.shlagemon.ListItem.legendary')">
          <div class="i-carbon-crown" />
        </span>
        <span
          v-if="mon.rarityFollowsLevel"
          v-tooltip="t('components.shlagemon.ListItem.odorElixir')"
          class="rounded-md bg-white px-0.5 text-sm text-emerald-600 leading-4 dark:bg-gray-900 dark:text-emerald-400"
          :aria-label="t('components.shlagemon.ListItem.odorElixirLabel')"
        >
          <div class="i-carbon-chemistry" />
        </span>
      </span>
      <ShlagemonLineageDot :base-id="mon.base.id" class="pointer-events-auto absolute bottom-1 right-1" />
      <span
        v-if="metric.kind === 'rarity'"
        class="pointer-events-none absolute bottom-1 left-1 rounded-full px-1.5 text-[11px] font-extrabold leading-4 tabular-nums"
        :class="rarityClass"
        :aria-label="`${t('components.shlagemon.ListItem.rarity')} ${mon.rarity}`"
      >{{ mon.rarity }}</span>
      <span v-else class="pointer-events-none absolute bottom-1 left-1 rounded-full bg-white px-1.5 text-[11px] font-bold leading-4 tabular-nums dark:bg-gray-900">{{ metric.text }}</span>
      <!-- Occupé : pastille de statut sur le sprite estompé -->
      <div v-if="mon.busy" class="pointer-events-none absolute inset-x-1 bottom-1 flex justify-center">
        <span class="max-w-full flex items-center gap-1 border border-gray-300 rounded-full bg-white px-2 text-[11px] font-bold leading-5 dark:border-gray-700 dark:bg-gray-900">
          <UiHourglass :animated="true" class="h-3 w-3 shrink-0" />
          <span class="truncate">{{ activity?.detail || t('components.shlagemon.ListItem.busy') }}</span>
        </span>
      </div>
    </div>
    <div class="flex items-center justify-center gap-1 text-sm font-semibold leading-tight">
      <span class="truncate">{{ t(mon.base.name) }}</span>
      <span
        v-if="mon.isNew"
        class="shrink-0 rounded bg-brand px-1 text-[9px] text-brand-on font-extrabold leading-4 tracking-wide uppercase"
      >{{ t('components.shlagemon.ListItem.new') }}</span>
    </div>
    <MultiExpHints v-if="showLineage" :mon="mon" class="justify-center" />
    <div class="flex flex-wrap items-center justify-center gap-1">
      <ShlagemonTypeIcon
        v-for="type in mon.base.types"
        :key="type.id"
        :value="type"
      />
    </div>
    <div v-if="item || isMultiExp || implants" class="flex items-center justify-center gap-1.5">
      <InventoryWearableItemIcon v-if="item" :item="item!" class="h-4 w-4" />
      <span
        v-if="isMultiExp"
        v-tooltip="t(multiExpItem.name)"
        :class="[multiExpItem.icon, multiExpItem.iconClass]"
        class="h-4 w-4"
        role="img"
        :aria-label="t(multiExpItem.name)"
      />
      <span
        v-if="implants"
        v-tooltip="t('components.shlagemon.ListItem.implants', { n: implants })"
        class="flex items-center text-[11px] text-sky-600 font-bold leading-none dark:text-sky-300"
        :aria-label="t('components.shlagemon.ListItem.implants', { n: implants })"
      >
        <span class="i-mdi:cog h-3.5 w-3.5" aria-hidden="true" />{{ implants }}
      </span>
    </div>
    <div
      class="pointer-events-none absolute bottom-1.5 left-2 right-2 h-1 overflow-hidden rounded-full bg-violet-500/20 dark:bg-white/15"
      role="progressbar"
      :aria-label="t('components.shlagemon.ListItem.xp')"
      :aria-valuemin="0"
      :aria-valuemax="100"
      :aria-valuenow="Math.round(xpPercent)"
    >
      <div class="h-full rounded-full bg-violet-500 dark:bg-violet-400" :style="{ width: `${xpPercent}%` }" />
    </div>
  </button>
</template>

<style scoped>
/*
 * Le navigateur saute le rendu (layout/paint) des lignes hors écran : sur un grand
 * Shlagédex, cela évite de recalculer des centaines de lignes invisibles.
 * `auto` mémorise la hauteur réelle une fois la ligne rendue.
 */
.dex-list-item {
  content-visibility: auto;
  contain-intrinsic-size: auto 4.25rem;
}
.dex-grid-item {
  content-visibility: auto;
  contain-intrinsic-size: auto 11rem;
}
</style>
