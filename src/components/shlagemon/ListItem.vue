<script setup lang="ts">
import type { AwayKind } from './AwayOverlay.vue'
import type { CardState, StateChip } from './StateChips.vue'
import type { DexSort } from '~/stores/dexFilter'
import type { WearableItem } from '~/type/item'
import type { DexShlagemon } from '~/type/shlagemon'
import { multiExp as multiExpItem, odorElixir } from '~/data/items'
import { toast } from '~/modules/toast'
import { xpForLevel } from '~/utils/dexFactory'
import { EXHAUSTION_MS, exhaustionRemainingMs, FATIGUE_MAX, FATIGUE_REST_PER_MIN, fatigueOf, formatRemaining, REST_SPEEDUP } from '~/utils/fatigue'
import { formatCompact, formatExact } from '~/utils/formatCompact'
import { implantTotal } from '~/utils/implants'
import { travelAction } from '~/utils/notificationActions'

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
const fatigueStore = useFatigueStore()
const activity = computed(() => {
  if (!_props.mon.busy || _props.mon.resting)
    return null
  // Lire l'horloge réactive : le temps restant se met à jour sans recharger.
  void fatigueStore.now
  return describeActivity(_props.mon)
})
const activityTip = computed(() => activity.value?.text ?? '')
const multiExpStore = useMultiExpStore()
/** Le Shlagémon partage l'XP via le Multi-EXP : affiché comme un objet équipé. */

/**
 * Carte « absente » : au repos, épuisée ou occupée. Elle est grisée, la progression
 * remplit son fond et un message centré dit où en est le Shlagémon.
 */
const away = computed<{ kind: AwayKind, icon: string, title: string, sub: string, progress: number } | null>(() => {
  const k = 'components.shlagemon.ListItem.away'
  const mon = _props.mon
  const remaining = (ms: number) => t(`${k}.remaining`, {
    time: formatRemaining(ms),
  })
  if (mon.resting) {
    const now = fatigueStore.now
    const fatigue = fatigueOf(mon, now)
    const ms = mon.exhaustedUntil
      ? exhaustionRemainingMs(mon, now)
      : (fatigue / FATIGUE_REST_PER_MIN) * 60_000
    const progress = mon.exhaustedUntil
      ? 1 - ms / (EXHAUSTION_MS / REST_SPEEDUP)
      : 1 - fatigue / FATIGUE_MAX
    return {
      kind: 'rest',
      icon: 'i-mdi:bed',
      title: t(`${k}.rest`),
      sub: remaining(ms),
      progress,
    }
  }
  if (activity.value) {
    const a = activity.value
    const kind = ['expedition', 'dojo', 'breeding'].includes(a.kind)
      ? a.kind
      : 'unknown'
    return {
      kind: 'activity',
      icon: 'i-carbon-hourglass',
      title: t(`${k}.${kind}`),
      sub: a.ready
        ? t(`${k}.ready`)
        : a.remainingMs > 0
          ? remaining(a.remainingMs)
          : '',
      progress: a.progress,
    }
  }
  if (fatigueStore.exhausted(mon)) {
    const ms = fatigueStore.remainingMs(mon)
    return {
      kind: 'exhausted',
      icon: 'i-mdi:sleep',
      title: t(`${k}.exhausted`),
      sub: remaining(ms),
      progress: 1 - ms / EXHAUSTION_MS,
    }
  }
  return null
})

/**
 * Voyage vers le village où récupérer le Shlagémon : activité terminée (labo, dojo,
 * élevage) ou repos à l'auberge. Absent tant qu'il travaille.
 */
const POI_BY_ACTIVITY = { expedition: 'laboratory', dojo: 'dojo', breeding: 'breeding' } as const
const travel = computed(() => {
  const mon = _props.mon
  if (mon.resting || fatigueStore.exhausted(mon))
    return travelAction('restHome') ?? null
  const a = activity.value
  if (!a?.ready || !(a.kind in POI_BY_ACTIVITY))
    return null
  return travelAction(POI_BY_ACTIVITY[a.kind as keyof typeof POI_BY_ACTIVITY]) ?? null
})
function onTravel() {
  const target = travel.value
  if (!target || target.kind !== 'travel')
    return
  if (!useKingShortcutStore().goTo(target.zoneId))
    toast(t('stores.notifications.travelBlocked'), { category: 'system', level: 0, pop: true })
}

const AWAY_BORDERS: Record<AwayKind, string> = {
  activity: '!border-sky-600 dark:!border-sky-400',
  rest: '!border-pink-600 dark:!border-pink-400',
  exhausted: '!border-red-600 dark:!border-red-400',
}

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
const metric = computed<{ kind: 'rarity' | 'text', text: string, exact?: string }>(() => {
  const { mon } = _props
  const k = 'components.shlagemon.ListItem'
  switch (_props.sortBy) {
    case 'attack':
      return {
        kind: 'text',
        text: `${t(`${k}.attack`)} ${formatCompact(mon.attack, locale.value)}`,
        exact: formatExact(mon.attack, locale.value),
      }
    case 'defense':
      return {
        kind: 'text',
        text: `${t(`${k}.defense`)} ${formatCompact(mon.defense, locale.value)}`,
        exact: formatExact(mon.defense, locale.value),
      }
    case 'count':
      return {
        kind: 'text',
        text: `×${formatCompact(mon.captureCount, locale.value)}`,
        exact: formatExact(mon.captureCount, locale.value),
      }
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

/**
 * Un seul cadre par carte : le plus fort des états cumulés l'emporte
 * (principal > nouveau > multi-EXP > légendaire > occupé). Les autres restent
 * visibles par leurs pastilles, jamais par la couleur seule.
 */
const frame = computed<CardState | null>(() => {
  if (_props.isActive)
    return 'principal'
  if (_props.isHighlighted || shouldHighlight.value)
    return 'new'
  if (isMultiExp.value)
    return 'multi'
  if (isLegendary.value)
    return 'legend'
  return _props.mon.busy ? 'busy' : null
})

/** Liseré épais en haut de la carte (pseudo-élément, pour survivre à l'animation « nouveau »). */
const STRIP = 'before:pointer-events-none before:absolute before:-left-0.5 before:-right-0.5 before:-top-0.5 before:h-1.5 before:rounded-t-lg before:content-[\'\']'

const FRAMES: Record<CardState, string> = {
  principal: `!border-sky-600 dark:!border-sky-400 !ring-[3px] !ring-sky-600/30 dark:!ring-sky-400/30 !bg-sky-500/5 ${STRIP} before:bg-sky-600 dark:before:bg-sky-400`,
  new: `!border-emerald-600/60 dark:!border-emerald-400/60 !ring-0 !bg-emerald-500/5 ${STRIP} before:bg-emerald-600 dark:before:bg-emerald-400`,
  multi: `!border-pink-600/60 dark:!border-pink-400/60 !ring-0 ${STRIP} before:bg-pink-600 dark:before:bg-pink-400`,
  legend: '!border-yellow-600 dark:!border-amber-400 !ring-0 bg-gradient-to-r from-yellow-600/15 dark:from-amber-400/15 to-transparent',
  busy: `!border-slate-500/60 dark:!border-slate-400/60 !ring-0 ${STRIP} before:bg-slate-500 dark:before:bg-slate-400 bg-[repeating-linear-gradient(135deg,transparent_0_6px,rgb(100_116_139/0.12)_6px_7px)]`,
}

/**
 * Ultra shiny : liseré arc-en-ciel fin posé PAR-DESSUS le cadre d'état (pseudo-élément
 * `after:`, voir le style en bas). Il ne remplace jamais le cadre : le liseré épais
 * du haut et la couleur d'état restent lisibles, seul le contour devient arc-en-ciel.
 */
const ULTRA = 'ultra-frame'

const itemClass = computed(() => {
  // Bordure de 2 px en toute circonstance : le cadre ne décale jamais le contenu.
  const base = '!border-2'
  // Absente : la couleur de l'absence prime sur le cadre (le voile grise le reste).
  const ultra = _props.mon.isUltra
    ? ` ${ULTRA}`
    : ''
  if (away.value)
    return `${base} ${AWAY_BORDERS[away.value.kind]} !opacity-100 !saturate-100${ultra}`
  return (frame.value
    ? `${base} ${FRAMES[frame.value]}`
    : `${base} border-gray-300 dark:border-gray-700`) + ultra
})

/** Pastilles : un signal par état cumulé, dans l'ordre de priorité du cadre. */
const chips = computed<StateChip[]>(() => {
  const k = 'components.shlagemon.ListItem'
  const out: StateChip[] = []
  if (_props.isActive) {
    out.push({
      state: 'principal',
      label: t(`${k}.principal`),
      icon: 'i-carbon-checkmark',
    })
  }
  if (shouldHighlight.value) {
    out.push({
      state: 'new',
      label: t(`${k}.new`),
      text: t(`${k}.new`),
    })
  }
  if (isMultiExp.value) {
    out.push({
      state: 'multi',
      label: t(multiExpItem.name),
      icon: multiExpItem.icon,
    })
  }
  if (_props.mon.isUltra) {
    out.push({
      state: 'ultra',
      label: t(`${k}.ultra`),
      icon: 'i-carbon-star-filled',
    })
  }
  if (isLegendary.value) {
    out.push({
      state: 'legend',
      label: t(`${k}.legendary`),
      icon: 'i-mdi:crown',
    })
  }
  if (fatigueStore.exhausted(_props.mon)) {
    out.push({
      state: 'tired',
      label: t(`${k}.exhausted`),
      icon: 'i-mdi:sleep-off',
    })
  }
  return out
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
    <ShlagemonAwayOverlay v-if="away" v-bind="away" :travel-label="travel?.label" @travel="onTravel" />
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
          :shiny="mon.isShiny" :ultra="mon.isUltra"
          class="h-full w-full rounded object-contain transition-opacity"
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
        <ShlagemonStateChips :chips="chips" />
        <span
          v-if="mon.rarityFollowsLevel"
          v-tooltip="t('components.shlagemon.ListItem.odorElixir')"
          class="shrink-0"
          :aria-label="t('components.shlagemon.ListItem.odorElixirLabel')"
        >
          <div class="inline-block align-middle text-base" :class="[odorElixir.icon, odorElixir.iconClass]" />
        </span>
      </div>
      <MultiExpLevelGap v-if="showLineage" :mon="mon" />
      <div class="min-w-0 flex items-center gap-1 overflow-hidden">
        <MultiExpHints v-if="showLineage" :mon="mon" class="shrink-0 !flex-nowrap" />
        <ShlagemonTypeIcon
          v-for="type in mon.base.types"
          :key="type.id"
          :value="type"
        />
        <!-- Équipement, Multi-EXP, implants : à la suite des types -->
        <span
          v-if="item || implants"
          class="ml-0.5 flex shrink-0 items-center gap-1"
        >
          <InventoryWearableItemIcon v-if="item" :item="item!" class="h-4 w-4" />
          <span
            v-if="implants"
            v-tooltip="t('components.shlagemon.ListItem.implants', { n: implants })"
            class="flex items-center text-[11px] text-sky-600 font-bold leading-none dark:text-sky-300"
            :aria-label="t('components.shlagemon.ListItem.implants', { n: implants })"
          >
            <span class="i-mdi:cog h-3.5 w-3.5" aria-hidden="true" />{{ formatCompact(implants, locale) }}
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
            <span class="mr-0.5 text-[10px] text-gray-500 font-bold uppercase dark:text-gray-400">{{ t('components.shlagemon.ListItem.levelShort') }}</span>{{ formatCompact(mon.lvl, locale) }}
          </div>
          <span
            v-if="metric.kind === 'rarity'"
            class="rounded-full px-2 text-[11px] font-extrabold leading-4 tabular-nums"
            :class="rarityClass"
            :aria-label="`${t('components.shlagemon.ListItem.rarity')} ${mon.rarity}`"
          >{{ mon.rarity }}</span>
          <span v-else v-tooltip="metric.exact ?? ''" class="max-w-full truncate text-[11px] text-gray-500 font-semibold leading-4 tabular-nums dark:text-gray-400">{{ metric.text }}</span>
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
      locked || disabled ? `${mon.busy || away ? '' : 'pointer-events-none'} opacity-50 saturate-0` : '',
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
        :shiny="mon.isShiny" :ultra="mon.isUltra"
        class="h-full w-full object-contain transition-opacity"
      />
      <div class="pointer-events-none absolute inset-x-1 top-1 flex items-start justify-between gap-1">
        <span class="shrink-0 border border-gray-300 rounded-md bg-white px-1.5 text-[11px] font-extrabold leading-4 dark:border-gray-700 dark:bg-gray-900">
          {{ t('components.shlagemon.ListItem.levelShort') }} {{ formatCompact(mon.lvl, locale) }}
        </span>
        <span class="pointer-events-auto min-w-0 flex flex-wrap items-center justify-end gap-1">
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
          <ShlagemonStateChips :chips="chips" class="flex-wrap justify-end" />
          <span
            v-if="mon.rarityFollowsLevel"
            v-tooltip="t('components.shlagemon.ListItem.odorElixir')"
            class="rounded-md bg-white px-0.5 text-sm leading-4 dark:bg-gray-900"
            :aria-label="t('components.shlagemon.ListItem.odorElixirLabel')"
          >
            <div :class="[odorElixir.icon, odorElixir.iconClass]" />
          </span>
        </span>
      </div>
      <ShlagemonLineageDot :base-id="mon.base.id" class="pointer-events-auto absolute bottom-1 right-1" />
      <span
        v-if="metric.kind === 'rarity'"
        class="pointer-events-none absolute bottom-1 left-1 rounded-full px-1.5 text-[11px] font-extrabold leading-4 tabular-nums"
        :class="rarityClass"
        :aria-label="`${t('components.shlagemon.ListItem.rarity')} ${mon.rarity}`"
      >{{ mon.rarity }}</span>
      <span v-else v-tooltip="metric.exact ?? ''" class="absolute bottom-1 left-1 max-w-[calc(100%-2.25rem)] truncate rounded-full bg-white px-1.5 text-[11px] font-bold leading-4 tabular-nums dark:bg-gray-900">{{ metric.text }}</span>
    </div>
    <div class="flex items-center justify-center gap-1 text-sm font-semibold leading-tight">
      <span class="truncate">{{ t(mon.base.name) }}</span>
    </div>
    <MultiExpLevelGap v-if="showLineage" :mon="mon" class="self-center" />
    <MultiExpHints v-if="showLineage" :mon="mon" class="justify-center" />
    <div class="flex flex-wrap items-center justify-center gap-1">
      <ShlagemonTypeIcon
        v-for="type in mon.base.types"
        :key="type.id"
        :value="type"
      />
    </div>
    <div v-if="item || implants" class="flex items-center justify-center gap-1.5">
      <InventoryWearableItemIcon v-if="item" :item="item!" class="h-4 w-4" />
      <span
        v-if="implants"
        v-tooltip="t('components.shlagemon.ListItem.implants', { n: implants })"
        class="flex items-center text-[11px] text-sky-600 font-bold leading-none dark:text-sky-300"
        :aria-label="t('components.shlagemon.ListItem.implants', { n: implants })"
      >
        <span class="i-mdi:cog h-3.5 w-3.5" aria-hidden="true" />{{ formatCompact(implants, locale) }}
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
    <ShlagemonAwayOverlay v-if="away" v-bind="away" :travel-label="travel?.label" @travel="onTravel" />
  </button>
</template>

<style>
/*
 * Cadre ultra shiny : anneau de 2 px en dégradé conique doux, découpé par un masque
 * (aucun blur ni filtre). Il tourne très lentement ; figé avec « réduire les animations ».
 * Non scopé : l'élément porteur est le composant racine d'UiListItem.
 */
@property --ultra-angle {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}
/* `content-visibility: auto` (liste) coupe tout ce qui dépasse de la carte : le
   cadre déborde sur la bordure, donc les cartes ultra shiny (rares) restent rendues. */
.ultra-frame,
.ultra-frame.dex-list-item,
.ultra-frame.dex-grid-item {
  position: relative;
  content-visibility: visible !important;
}
.ultra-frame::after {
  content: '';
  position: absolute;
  inset: -2px;
  padding: 2px;
  border-radius: inherit;
  pointer-events: none;
  background: conic-gradient(
    from var(--ultra-angle),
    #f87171,
    #fbbf24,
    #a3e635,
    #34d399,
    #38bdf8,
    #818cf8,
    #e879f9,
    #f87171
  );
  -webkit-mask:
    linear-gradient(#000 0 0) content-box,
    linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask:
    linear-gradient(#000 0 0) content-box exclude,
    linear-gradient(#000 0 0);
  animation: ultra-spin 24s linear infinite;
}
@keyframes ultra-spin {
  to {
    --ultra-angle: 360deg;
  }
}
html.reduce-motion .ultra-frame::after {
  animation: none;
}
</style>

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
