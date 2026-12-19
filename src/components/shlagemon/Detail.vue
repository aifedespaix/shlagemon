<script setup lang="ts">
import type { DexInfoLive } from '~/stores/dexInfoModal'
import type { DexShlagemon } from '~/type/shlagemon'
import { odorElixir } from '~/data/items'
import { xpForLevel } from '~/utils/dexFactory'

/**
 * Fiche d'un Shlagémon possédé, affichée dans un `UiModal` (le parent fournit le
 * gabarit et la croix). Une colonne sur mobile ; sur PC, à gauche le visuel,
 * l'objet tenu et l'historique, à droite l'état, les stats et l'évolution. Les actions restent collées en bas. Les sections sont
 * des sous-composants partagés avec la fiche de combat (`FightInfo`).
 */
const props = defineProps<{
  mon: DexShlagemon | null
  /** Ouverte depuis un combat : lecture seule (ni relâcher, ni changer de principal, ni équiper). */
  fight?: boolean
  /** PV en direct, le combat les suit hors de l'objet. */
  live?: (() => DexInfoLive) | null
}>()
const emit = defineEmits<{
  (e: 'release'): void
  (e: 'active'): void
}>()

const { t } = useI18n()
const { describe: describeActivity } = useShlagemonActivity()
const activity = computed(() => (props.mon
  ? describeActivity(props.mon)
  : null))
const developer = useDeveloperStore()
const store = useShlagedexStore()
const disease = useDiseaseStore()
const showConfirm = ref(false)

const MAX_LEVEL = computed(() => useAnomalyStore().maxLevel)

const isActive = computed(() => !!props.mon && props.mon.id === store.activeShlagemon?.id)
const mainBlocked = computed(() => {
  if (isActive.value)
    return ''
  if (props.mon?.busy)
    return 'mainBusy'
  if (disease.active)
    return 'mainSick'
  return ''
})
const isSick = computed(() => disease.active && isActive.value)
const isMaxLevel = computed(() => (props.mon?.lvl ?? 0) >= MAX_LEVEL.value)
const hpNow = computed(() => props.live
  ? props.live().hp
  : props.mon?.hpCurrent ?? 0)
const hpMaxNow = computed(() => props.live
  ? props.live().maxHp
  : props.mon?.hp ?? 0)
const xpMax = computed(() => xpForLevel(props.mon?.lvl ?? 1))

const shinyOverride = computed({
  get: () => props.mon?.isShiny ?? false,
  set: (value: boolean) => {
    if (!props.mon)
      return
    // eslint-disable-next-line vue/no-mutating-props
    props.mon.isShiny = value
  },
})

function setActive() {
  if (props.mon) {
    store.setActiveShlagemon(props.mon)
    emit('active')
  }
}

function confirmRelease() {
  if (props.mon)
    store.releaseShlagemon(props.mon)
  emit('release')
  showConfirm.value = false
}

/** Affiche ou cache la forme ultra shiny (débloquée par sa capture). */
function toggleUltra() {
  if (props.mon)
    // eslint-disable-next-line vue/no-mutating-props
    props.mon.isUltra = !props.mon.isUltra
}
</script>

<template>
  <div v-if="mon" class="detail min-h-full flex flex-col">
    <ShlagemonDetailHeader :mon="mon">
      <UiCheckBox
        v-if="developer.debug"
        v-model="shinyOverride"
        class="flex items-center gap-1 text-xs"
      >
        {{ t('components.shlagemon.Detail.debug.shiny') }}
      </UiCheckBox>
    </ShlagemonDetailHeader>

    <div v-if="mon.ultraUnlocked" class="mx-4 flex items-center justify-between gap-3 border border-violet-500/40 rounded-xl bg-violet-500/10 px-3 py-2 text-sm">
      <span class="font-semibold">{{ t('components.shlagemon.Detail.ultraForm') }}</span>
      <UiButton size="sm" :type="mon.isUltra ? 'valid' : 'default'" :variant="mon.isUltra ? 'solid' : 'outline'" :aria-pressed="!!mon.isUltra" @click="toggleUltra">
        {{ mon.isUltra ? t('components.shlagemon.Detail.ultraOn') : t('components.shlagemon.Detail.ultraOff') }}
      </UiButton>
    </div>

    <div class="grid flex-1 gap-4 px-4 pb-4 sm:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] sm:items-start">
      <!-- Colonne gauche (PC) : visuel, objet tenu, historique. Sur mobile le wrapper disparaît (contents) -->
      <div class="contents sm:flex sm:flex-col sm:gap-4">
        <ShlagemonDetailVisual :mon="mon">
          <ShlagemonDetailChip v-if="isActive" tone="bg-brand/15 text-brand-ink">
            <span i-carbon-star-filled /> {{ t('components.shlagemon.Detail.main') }}
          </ShlagemonDetailChip>
          <ShlagemonDetailChip v-if="mon.isShiny" tone="bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300">
            <span i-carbon-sparkle /> {{ t('components.shlagemon.Detail.shiny') }}
          </ShlagemonDetailChip>
          <ShlagemonDetailChip v-if="mon.ultraUnlocked" tone="bg-violet-500/15 text-violet-700 dark:text-violet-300">
            <span i-carbon-sparkle /> {{ t('components.shlagemon.Detail.ultraChip') }}
          </ShlagemonDetailChip>
          <ShlagemonDetailChip v-if="mon.rarityFollowsLevel" v-tooltip="t('components.shlagemon.Detail.odorElixirTip')" tone="bg-yellow-500/15 text-yellow-700 dark:text-yellow-300">
            <span :class="[odorElixir.icon, odorElixir.iconClass]" /> {{ t('components.shlagemon.Detail.odorElixir') }}
          </ShlagemonDetailChip>
          <ShlagemonDetailChip v-if="isSick" tone="bg-red-500/15 text-red-700 dark:text-red-300">
            <span i-carbon-warning /> {{ t('components.shlagemon.Detail.sick') }}
          </ShlagemonDetailChip>
          <ShlagemonDetailChip v-if="mon.busy" tone="bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <span i-carbon-time /> {{ activity?.text ?? t('components.shlagemon.Detail.busy') }}
          </ShlagemonDetailChip>
        </ShlagemonDetailVisual>
        <MultiExpDetailAction v-if="!fight" :mon="mon" class="order-1 sm:order-none" />
        <ShlagemonDetailHeldItem :mon="mon" :editable="!fight" class="order-5 sm:order-none" />
        <ShlagemonDetailHistory :mon="mon" class="order-6 sm:order-none" />
      </div>

      <!-- Colonne droite (PC) : état, stats, évolution -->
      <div class="contents sm:min-w-0 sm:flex sm:flex-col sm:gap-4">
        <ShlagemonDetailVitals :hp="hpNow" :hp-max="hpMaxNow" :xp="mon.xp" :xp-max="xpMax" :max-level="isMaxLevel" class="order-2 sm:order-none" />
        <ShlagemonFatigueBar :mon="mon" always class="order-2 sm:order-none" />
        <ShlagemonDetailStatBars :mon="mon" show-implants class="order-3 sm:order-none" />
        <ShlagemonDetailEvolution :mon="mon" :editable="!fight" class="order-4 sm:order-none" />
        <ShlagemonDetailLineage :mon="mon" class="order-4 sm:order-none" />
      </div>
    </div>

    <p class="mx-4 mb-4 rounded-xl bg-gray-100 p-3 text-sm text-gray-600 italic dark:bg-white/5 dark:text-gray-300">
      {{ t(mon.base.description) }}
    </p>

    <!-- Actions : toujours visibles en bas de la fiche -->
    <footer v-if="!fight" class="detail-actions sticky bottom-0 mt-auto flex flex-wrap items-center gap-2 bg-white px-4 py-3 dark:bg-gray-900">
      <UiButton type="danger" variant="outline" class="flex items-center gap-1" @click="showConfirm = true">
        <div i-carbon-trash-can />
        {{ t('components.shlagemon.Detail.release') }}
      </UiButton>
      <UiButton
        type="primary"
        class="flex flex-1 items-center justify-center gap-1"
        :disabled="isActive || !!mainBlocked"
        :title="mainBlocked ? t(`components.shlagemon.Detail.${mainBlocked}`) : undefined"
        @click="setActive"
      >
        <div :class="isActive ? 'i-carbon-checkmark' : 'i-carbon-star-filled'" />
        {{ isActive ? t('components.shlagemon.Detail.main') : t('components.shlagemon.Detail.setMain') }}
      </UiButton>
      <p v-if="mainBlocked" class="basis-full text-center text-xs opacity-70">
        {{ t(`components.shlagemon.Detail.${mainBlocked}`) }}
      </p>
    </footer>

    <UiModal v-model="showConfirm" size="sm" :title="t('components.shlagemon.Detail.confirmTitle')" :close-on-outside-click="false">
      <div class="flex flex-col items-center gap-4">
        <p class="text-center text-sm">
          {{ t('components.shlagemon.Detail.confirmText') }}
        </p>
        <div class="flex gap-2">
          <UiButton type="valid" class="flex items-center gap-1" @click="confirmRelease">
            <div i-carbon-checkmark />
            {{ t('components.shlagemon.Detail.yes') }}
          </UiButton>
          <UiButton type="danger" class="flex items-center gap-1" @click="showConfirm = false">
            <div i-carbon-close />
            {{ t('components.shlagemon.Detail.no') }}
          </UiButton>
        </div>
      </div>
    </UiModal>
  </div>
</template>

<style scoped>
.detail-actions {
  border-top: 1px solid rgb(0 0 0 / 0.08);
}
.dark .detail-actions {
  border-top-color: rgb(255 255 255 / 0.1);
}
</style>
