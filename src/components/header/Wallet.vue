<script setup lang="ts">
/**
 * Les favoris et les effets en cours. Toute la zone est un seul bouton qui
 * ouvre « Ta partie » : sur téléphone, on n'a pas à viser une valeur précise.
 */
const props = defineProps<{
  /** Une seule rangée de pastilles (grand écran) au lieu de la grille à deux lignes. */
  row?: boolean
}>()

const { favorites } = useHeaderStats()
const bar = useBarStore()
const disease = useDiseaseStore()
const { t } = useI18n()

const show = ref(false)
const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root, undefined, { box: 'border-box' })
const columns = computed(() => !width.value || width.value >= 168
  ? 3
  : 2)
/** Cellules étroites : on coupe la décimale des grands nombres. */
const tight = computed(() => !props.row && width.value > 0 && width.value / columns.value < 80)

interface Effect {
  id: 'drunk' | 'sick'
  name: string
  /** Temps ou combats restants. */
  value: string
  /** Part restante (0 à 1) : le fond coloré se vide. */
  left: number
  tooltip: string
}

const effects = computed<Effect[]>(() => {
  const list: Effect[] = []
  if (bar.drunkLevel > 0) {
    const seconds = bar.drunkSecondsLeft
    const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
    const level = t(`components.bar.DrunkChip.levels.${bar.drunkLevel}`)
    list.push({
      id: 'drunk',
      name: t('components.header.Wallet.drunk'),
      value: time,
      left: bar.drunkTotalSeconds > 0
        ? Math.min(1, seconds / bar.drunkTotalSeconds)
        : 1,
      tooltip: t('components.bar.DrunkChip.tooltip', { level, time }),
    })
  }
  if (disease.active) {
    list.push({
      id: 'sick',
      name: t('components.header.Wallet.sickShort'),
      value: t('components.header.Wallet.fights', { n: disease.remaining }, disease.remaining),
      left: disease.total > 0
        ? Math.min(1, disease.remaining / disease.total)
        : 1,
      tooltip: t('components.header.Wallet.sick', { n: disease.remaining }),
    })
  }
  return list
})

function barText(value: string) {
  return tight.value && value.length > 6
    ? value.replace(/[.,]\d(?=\D)/, '')
    : value
}

const cells = computed(() => {
  const list = favorites.value.map(stat => ({
    key: stat.id,
    stat,
    text: barText(stat.short),
    tooltip: `${t(`components.header.GameStats.stats.${stat.id}.name`)} : ${stat.exact}`,
  }))
  return props.row
    ? list
    : list.slice(0, columns.value * 2)
})

const label = computed(() => [
  t('components.header.Wallet.open'),
  ...effects.value.map(e => e.tooltip),
  ...cells.value.map(c => c.tooltip),
].join(', '))
</script>

<template>
  <button
    ref="root"
    type="button"
    class="relative min-w-0 cursor-pointer outline-none transition active:scale-98 focus-visible:ring-2 focus-visible:ring-brand-500"
    :class="row
      ? 'flex shrink items-center gap-1 overflow-hidden rounded-full p-0.5 ring-1 ring-inset ring-gray-300/80 hover:ring-brand-500 dark:ring-gray-700'
      : 'grid h-[42px] flex-1 grid-flow-row grid-rows-2 items-center gap-x-0.5 rounded-xl bg-black/5 py-0.5 pl-1.5 pr-0.5 text-left dark:bg-white/7'"
    :style="row ? undefined : { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }"
    aria-haspopup="dialog"
    :aria-label="label"
    data-test="header-wallet"
    @click="show = true"
  >
    <span v-if="!cells.length" class="col-span-full truncate px-2 text-xs op-70">
      {{ t('components.header.Wallet.empty') }}
    </span>
    <span
      v-for="cell in cells"
      :key="cell.key"
      v-tooltip.bottom="row ? cell.tooltip : undefined"
      class="min-w-0 inline-flex items-center whitespace-nowrap font-bold leading-none font-mono tabular-nums"
      :class="[
        effects.length ? 'op-20 grayscale' : '',
        row ? 'gap-1.5 rounded-full bg-black/5 px-2.5 py-1.5 text-xs dark:bg-white/10' : tight ? 'gap-0.5 text-[10px]' : 'gap-1 text-[11.5px]',
        cell.stat.negative ? 'text-red-600 dark:text-red-400' : '',
      ]"
    >
      <HeaderStatIcon :id="cell.stat.id" :class="tight ? 'h-[11px] w-[11px]' : 'h-3.5 w-3.5'" />
      <span>{{ cell.text }}</span>
    </span>

    <!-- Ivre ou malade : l'effet prend le dessus, les valeurs restent devinables derrière. -->
    <span
      v-if="effects.length"
      class="absolute inset-0 flex overflow-hidden rounded-[inherit]"
      :class="row ? 'flex-row' : 'flex-col'"
      data-test="header-effects"
    >
      <span
        v-for="effect in effects"
        :key="effect.id"
        v-tooltip.bottom="row ? effect.tooltip : undefined"
        class="relative min-h-0 flex flex-1 items-center justify-center"
      >
        <span
          class="absolute inset-y-0 left-0 border-r-2 transition-[width] duration-1000 ease-linear"
          :class="effect.id === 'drunk' ? 'border-amber-500 bg-amber-500/35' : 'border-lime-500 bg-lime-600/35'"
          :style="{ width: `${Math.max(3, effect.left * 100)}%` }"
          aria-hidden="true"
        />
        <span class="effect-text relative flex items-center gap-1.5 whitespace-nowrap font-bold leading-none" :class="effects.length > 1 && !row ? 'text-xs' : 'text-sm'">
          <span
            class="h-4 w-4 shrink-0"
            :class="effect.id === 'drunk' ? 'i-game-icons:beer-stein text-amber-500' : 'i-mdi:emoticon-sick text-red-500'"
            aria-hidden="true"
          />
          {{ effect.name }}
          <span class="font-mono tabular-nums">{{ effect.value }}</span>
        </span>
      </span>
    </span>
  </button>
  <HeaderGameStats v-model="show" />
</template>

<style scoped>
/* Halo de la couleur du fond : le texte reste lisible par-dessus les valeurs. */
.effect-text {
  text-shadow:
    0 0 4px rgb(255 255 255 / 0.9),
    0 0 4px rgb(255 255 255 / 0.9);
}
</style>

<style>
html.dark .effect-text {
  text-shadow:
    0 0 4px rgb(17 24 39),
    0 0 4px rgb(17 24 39);
}
</style>
