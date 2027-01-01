<script setup lang="ts">
import type { DexInfoLive } from '~/stores/dexInfoModal'
import type { DexShlagemon } from '~/type/shlagemon'
import { odorElixir } from '~/data/items'
import { xpForLevel } from '~/utils/dexFactory'
import { hasShiny, looksShiny } from '~/utils/shiny'

/**
 * Fiche ouverte en touchant un Shlagémon pendant un combat, même structure que
 * `Detail` (sous-composants partagés) mais sans action qui perturberait le
 * combat. Le Shlagémon du joueur (`own`) montre tout : PV en direct, XP, stats,
 * lignée, évolution, objet, historique. Un adversaire montre ce qui aide à choisir quoi
 * jouer (types, PV en direct, stats) et si l'espèce est déjà dans le Shlagédex ;
 * XP, lignée, évolution, objet, historique et implants lui sont cachés.
 */
const props = defineProps<{
  mon: DexShlagemon
  own?: boolean
  live?: (() => DexInfoLive) | null
}>()

const { t } = useI18n()
const store = useShlagedexStore()
const disease = useDiseaseStore()
const multiExp = useMultiExpStore()

const MAX_LEVEL = computed(() => useAnomalyStore().maxLevel)

const hp = computed(() => props.live
  ? props.live().hp
  : props.mon.hpCurrent)
const hpMax = computed(() => props.live
  ? props.live().maxHp
  : props.mon.hp)
const xpMax = computed(() => xpForLevel(props.mon.lvl))
const isMaxLevel = computed(() => props.mon.lvl >= MAX_LEVEL.value)

const isActive = computed(() => !!props.own && props.mon.id === store.activeShlagemon?.id)
const isSick = computed(() => !!props.own && disease.active && isActive.value)
const inMultiExp = computed(() => !!props.own && !multiExp.paused && multiExp.isMember(props.mon.id))

/** Exemplaires de la même espèce dans le Shlagédex du joueur (pour un adversaire). */
const sameSpecies = computed(() => store.shlagemons.filter(m => m.base.id === props.mon.base.id))
const speciesOwned = computed(() => sameSpecies.value.length > 0)
const bestLevel = computed(() => Math.max(0, ...sameSpecies.value.map(m => m.lvl)))
const shinyOwned = computed(() => sameSpecies.value.some(m => hasShiny(m)))
const newShiny = computed(() => !props.own && props.mon.isShiny && !shinyOwned.value)
/** La description n'est lisible qu'une fois l'espèce possédée. */
const showDescription = computed(() => !!props.own || speciesOwned.value)
</script>

<template>
  <div class="detail min-h-full flex flex-col">
    <ShlagemonDetailHeader :mon="mon" />

    <div class="grid flex-1 gap-4 px-4 pb-4 sm:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
      <ShlagemonDetailVisual :mon="mon" :openable="!!own">
        <ShlagemonDetailChip v-if="isActive" tone="bg-brand/15 text-brand-ink">
          <span i-carbon-star-filled /> {{ t('components.shlagemon.Detail.main') }}
        </ShlagemonDetailChip>
        <ShlagemonDetailChip v-if="looksShiny(mon)" tone="bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300">
          <span class="i-mdi:star-four-points" /> {{ t('components.shlagemon.Detail.shiny') }}
        </ShlagemonDetailChip>
        <ShlagemonDetailChip v-if="mon.rarityFollowsLevel" v-tooltip="t('components.shlagemon.Detail.odorElixirTip')" tone="bg-yellow-500/15 text-yellow-700 dark:text-yellow-300">
          <span :class="[odorElixir.icon, odorElixir.iconClass]" /> {{ t('components.shlagemon.Detail.odorElixir') }}
        </ShlagemonDetailChip>
        <ShlagemonDetailChip v-if="inMultiExp" tone="bg-violet-500/15 text-violet-700 dark:text-violet-300">
          <span i-carbon-growth /> {{ t('components.shlagemon.Detail.multiExp') }}
        </ShlagemonDetailChip>
        <ShlagemonDetailChip v-if="isSick" tone="bg-red-500/15 text-red-700 dark:text-red-300">
          <span i-carbon-warning /> {{ t('components.shlagemon.Detail.sick') }}
        </ShlagemonDetailChip>
      </ShlagemonDetailVisual>

      <div class="min-w-0 flex flex-col gap-4">
        <ShlagemonDetailVitals
          :hp="hp"
          :hp-max="hpMax"
          :xp="own ? mon.xp : undefined"
          :xp-max="own ? xpMax : undefined"
          :max-level="isMaxLevel"
        />

        <ShlagemonDetailBlock v-if="!own" :title="t('components.shlagemon.FightInfo.enemyTitle')">
          <p class="flex items-center gap-2 text-sm font-semibold">
            <span :class="speciesOwned ? 'i-carbon-checkmark-filled text-emerald-500' : 'i-carbon-circle-dash text-gray-400'" aria-hidden="true" />
            {{ speciesOwned ? t('components.shlagemon.FightInfo.owned') : t('components.shlagemon.FightInfo.notOwned') }}
          </p>
          <p class="text-xs text-gray-500 dark:text-gray-400">
            {{ speciesOwned
              ? t('components.shlagemon.FightInfo.ownedDetail', { level: bestLevel })
              : t('components.shlagemon.FightInfo.notOwnedDetail') }}
          </p>
          <p v-if="newShiny" class="flex items-center gap-1 text-xs text-fuchsia-700 font-semibold dark:text-fuchsia-300">
            <span class="i-mdi:star-four-points" /> {{ t('components.shlagemon.FightInfo.shinyNew') }}
          </p>
        </ShlagemonDetailBlock>

        <ShlagemonDetailStatBars :mon="mon" :show-implants="own" />
        <template v-if="own">
          <ShlagemonDetailLineage :mon="mon" />
          <ShlagemonDetailEvolution :mon="mon" />
          <ShlagemonDetailHeldItem :mon="mon" />
          <ShlagemonDetailHistory :mon="mon" />
        </template>
      </div>
    </div>

    <p
      v-if="showDescription"
      class="mx-4 mb-4 rounded-xl bg-gray-100 p-3 text-sm text-gray-600 italic dark:bg-white/5 dark:text-gray-300"
    >
      {{ t(mon.base.description) }}
    </p>
  </div>
</template>
