<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import WearableItemIcon from '~/components/inventory/WearableItemIcon.vue'
import { allItems } from '~/data/items'
import { useDexDetailModalStore } from '~/stores/dexDetailModal'
import { xpForLevel } from '~/utils/dexFactory'
import { IMPLANT_IDS } from '~/utils/implants'

/**
 * Fiche d'un Shlagémon, affichée dans un `UiModal` (le parent fournit le
 * gabarit et la croix). Une colonne sur mobile ; sur PC, le visuel à gauche et
 * les sections (état, stats, évolution, objet, historique) à droite. Les
 * actions restent collées en bas.
 */
const props = defineProps<{ mon: DexShlagemon | null }>()
const emit = defineEmits<{
  (e: 'release'): void
  (e: 'active'): void
}>()

const { t } = useI18n()
const developer = useDeveloperStore()
const store = useShlagedexStore()
const wearableItemStore = useWearableItemStore()
const equipModal = useWearableEquipModalStore()
const disease = useDiseaseStore()
const multiExp = useMultiExpStore()
const detailModal = useDexDetailModalStore()
const showConfirm = ref(false)

const MAX_LEVEL = 100

const isActive = computed(() => !!props.mon && props.mon.id === store.activeShlagemon?.id)
const isSick = computed(() => disease.active && isActive.value)
const inMultiExp = computed(() => !!props.mon && multiExp.isMember(props.mon.id))

const hpMax = computed(() => Math.max(1, props.mon?.hp ?? 1))
const hpCurrent = computed(() => Math.max(0, Math.min(props.mon?.hpCurrent ?? 0, hpMax.value)))
const hpRatio = computed(() => hpCurrent.value / hpMax.value)
const hpColor = computed(() => {
  if (hpRatio.value <= 0.25)
    return 'bg-red-500'
  if (hpRatio.value <= 0.5)
    return 'bg-amber-500'
  return 'bg-emerald-500'
})

const isMaxLevel = computed(() => (props.mon?.lvl ?? 0) >= MAX_LEVEL)
const xpMax = computed(() => xpForLevel(props.mon?.lvl ?? 1))
const xpRatio = computed(() => isMaxLevel.value
  ? 1
  : Math.min(1, (props.mon?.xp ?? 0) / xpMax.value))

/** Attaque, défense et puanteur, comparées entre elles (la plus haute = barre pleine). */
const stats = computed(() => {
  const m = props.mon
  if (!m)
    return []
  const rows = [
    {
      key: 'attack',
      label: t('components.shlagemon.Detail.attack'),
      value: m.attack,
      icon: 'i-carbon-fire',
    },
    {
      key: 'defense',
      label: t('components.shlagemon.Detail.defense'),
      value: m.defense,
      icon: 'i-carbon-security',
    },
    {
      key: 'smell',
      label: t('components.shlagemon.Detail.smell'),
      value: m.smelling,
      icon: 'i-carbon-cloud',
    },
  ]
  const top = Math.max(1, ...rows.map(r => r.value))
  return rows.map(r => ({
    ...r,
    ratio: Math.max(0.06, r.value / top),
  }))
})

const implants = computed(() => IMPLANT_IDS
  .map(id => ({ id, level: props.mon?.implants?.[id] ?? 0 }))
  .filter(i => i.level > 0))

const allowEvolution = computed({
  get: () => props.mon?.allowEvolution ?? true,
  set: (val: boolean) => {
    if (props.mon)
      // eslint-disable-next-line vue/no-mutating-props
      (props.mon.allowEvolution = val)
  },
})

const shinyOverride = computed({
  get: () => props.mon?.isShiny ?? false,
  set: (value: boolean) => {
    if (!props.mon)
      return
    // eslint-disable-next-line vue/no-mutating-props
    props.mon.isShiny = value
  },
})

const heldItem = computed(() => {
  if (!props.mon?.heldItemId)
    return null
  return allItems.find(i => i.id === props.mon!.heldItemId) || null
})

const ownedEvolution = computed(() => {
  if (!props.mon?.base.evolution)
    return null
  return store.shlagemons.find(m => m.base.id === props.mon!.base.evolution!.base.id) || null
})

const evolutionInfo = computed(() => {
  if (!props.mon?.base.evolution)
    return null
  const { condition } = props.mon.base.evolution
  if (condition.type === 'lvl')
    return t('components.shlagemon.Detail.evolveByLevel', { level: condition.value })
  if (condition.type === 'item') {
    return t('components.shlagemon.Detail.evolveByItem', {
      item: t(condition.value.name),
    })
  }
  return null
})

/** Progression vers l'évolution par niveau (absente pour une évolution par objet). */
const evolutionProgress = computed(() => {
  const evo = props.mon?.base.evolution
  if (!props.mon || !evo || evo.condition.type !== 'lvl')
    return null
  const target = evo.condition.value
  return {
    target,
    ratio: Math.min(1, props.mon.lvl / target),
    ready: props.mon.lvl >= target,
  }
})

const captureDate = computed(() => props.mon
  ? new Date(props.mon.captureDate).toLocaleDateString()
  : '')

function setActive() {
  if (props.mon) {
    store.setActiveShlagemon(props.mon)
    emit('active')
  }
}

function requestRelease() {
  showConfirm.value = true
}

function confirmRelease() {
  if (props.mon)
    store.releaseShlagemon(props.mon)
  emit('release')
  showConfirm.value = false
}

function cancelRelease() {
  showConfirm.value = false
}

function openEquip() {
  if (props.mon)
    equipModal.open(props.mon)
}

function openOwnedEvolution() {
  if (ownedEvolution.value)
    detailModal.open(ownedEvolution.value)
}
</script>

<template>
  <div v-if="mon" class="detail min-h-full flex flex-col">
    <!-- En-tête : identité (la croix du gabarit flotte à droite) -->
    <header class="flex items-center gap-3 px-4 pb-3 pr-16 pt-4 sm:pt-5">
      <ShlagemonRarityInfo :rarity="mon.rarity" class="shrink-0" />
      <div class="min-w-0">
        <h2 class="truncate text-xl font-bold leading-tight">
          <span :class="mon.isShiny ? 'shiny-text' : ''">{{ t(mon.base.name) }}</span>
        </h2>
        <p class="flex flex-wrap items-center gap-x-2 text-sm text-gray-500 dark:text-gray-400">
          <span class="text-gray-700 font-semibold dark:text-gray-200">{{ t('components.shlagemon.Detail.level', { n: mon.lvl }) }}</span>
          <span v-if="mon.sex" :aria-label="t(`components.shlagemon.Detail.sex.${mon.sex}`)">
            <span :class="mon.sex === 'male' ? 'i-carbon-gender-male' : 'i-carbon-gender-female'" class="align-text-bottom" />
          </span>
          <UiCheckBox
            v-if="developer.debug"
            v-model="shinyOverride"
            class="flex items-center gap-1 text-xs"
          >
            {{ t('components.shlagemon.Detail.debug.shiny') }}
          </UiCheckBox>
        </p>
      </div>
    </header>

    <div class="grid flex-1 gap-4 px-4 pb-4 sm:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
      <!-- Colonne visuel -->
      <section class="flex flex-col gap-3">
        <div class="h-36 flex items-center justify-center rounded-xl bg-gray-100 p-3 sm:h-56 dark:bg-white/5">
          <ShlagemonImage
            :id="mon.base.id"
            :alt="t(mon.base.name)"
            :shiny="mon.isShiny"
            class="h-full object-contain"
          />
        </div>
        <div class="flex flex-wrap items-center justify-center gap-2">
          <ShlagemonType
            v-for="type in mon.base.types"
            :key="type.id"
            :value="type"
            size="sm"
            open-on-click
          />
        </div>
        <ul class="flex flex-wrap justify-center gap-1.5 text-xs font-semibold empty:hidden">
          <li v-if="isActive" class="chip bg-brand/15 text-brand-ink">
            <span i-carbon-star-filled /> {{ t('components.shlagemon.Detail.main') }}
          </li>
          <li v-if="mon.isShiny" class="chip bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300">
            <span i-carbon-sparkle /> {{ t('components.shlagemon.Detail.shiny') }}
          </li>
          <li v-if="inMultiExp" class="chip bg-violet-500/15 text-violet-700 dark:text-violet-300">
            <span i-carbon-growth /> {{ t('components.shlagemon.Detail.multiExp') }}
          </li>
          <li v-if="isSick" class="chip bg-red-500/15 text-red-700 dark:text-red-300">
            <span i-carbon-warning /> {{ t('components.shlagemon.Detail.sick') }}
          </li>
          <li v-if="mon.busy" class="chip bg-amber-500/15 text-amber-700 dark:text-amber-300">
            <span i-carbon-time /> {{ t('components.shlagemon.Detail.busy') }}
          </li>
        </ul>
      </section>

      <!-- Colonne informations -->
      <div class="min-w-0 flex flex-col gap-4">
        <section class="block-card">
          <div class="flex items-baseline justify-between gap-2 text-sm">
            <h3 class="label">
              {{ t('components.shlagemon.Detail.hp') }}
            </h3>
            <span class="font-bold tabular-nums">{{ hpCurrent.toLocaleString() }} <span class="text-gray-500 font-normal dark:text-gray-400">/ {{ hpMax.toLocaleString() }}</span></span>
          </div>
          <div class="bar" role="progressbar" :aria-valuenow="hpCurrent" aria-valuemin="0" :aria-valuemax="hpMax" :aria-label="t('components.shlagemon.Detail.hp')">
            <div class="bar-fill" :class="hpColor" :style="{ width: `${hpRatio * 100}%` }" />
          </div>
          <div class="mt-1 flex items-baseline justify-between gap-2 text-sm">
            <h3 class="label">
              {{ t('components.shlagemon.Detail.xp') }}
            </h3>
            <span v-if="isMaxLevel" class="font-bold">{{ t('components.shlagemon.Detail.maxLevel') }}</span>
            <span v-else class="font-bold tabular-nums">{{ mon.xp.toLocaleString() }} <span class="text-gray-500 font-normal dark:text-gray-400">/ {{ xpMax.toLocaleString() }}</span></span>
          </div>
          <div class="bar" role="progressbar" :aria-valuenow="Math.round(xpRatio * 100)" aria-valuemin="0" aria-valuemax="100" :aria-label="t('components.shlagemon.Detail.xp')">
            <div class="bar-fill bg-violet-500" :style="{ width: `${xpRatio * 100}%` }" />
          </div>
        </section>

        <section class="block-card">
          <h3 class="label">
            {{ t('components.shlagemon.Detail.stats') }}
          </h3>
          <ul class="flex flex-col gap-2">
            <li v-for="s in stats" :key="s.key" class="grid grid-cols-[1.25rem_5.5rem_1fr_auto] items-center gap-2 text-sm">
              <span :class="s.icon" class="text-gray-500 dark:text-gray-400" aria-hidden="true" />
              <span class="truncate">{{ s.label }}</span>
              <div class="bar bar-sm">
                <div class="bar-fill bg-brand" :style="{ width: `${s.ratio * 100}%` }" />
              </div>
              <span class="min-w-10 text-right font-bold tabular-nums">{{ s.value.toLocaleString() }}</span>
            </li>
          </ul>
          <div v-if="implants.length" class="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
            <span class="label">{{ t('components.shlagemon.Detail.implants') }}</span>
            <span
              v-for="i in implants"
              :key="i.id"
              class="chip bg-gray-200 dark:bg-white/10"
            >
              {{ t(`components.factory.ImplantCard.implants.${i.id}.effect`) }} · {{ t('components.factory.ImplantCard.level', { n: i.level }) }}
            </span>
          </div>
        </section>

        <section v-if="evolutionInfo" class="block-card">
          <h3 class="label">
            {{ t('components.shlagemon.Detail.evolution') }}
          </h3>
          <button
            v-if="ownedEvolution"
            type="button"
            class="evo-row w-full text-left"
            @click="openOwnedEvolution"
          >
            <span class="flex-1">{{ evolutionInfo }}</span>
            <BallIcon class="h-4 w-4 shrink-0" />
          </button>
          <p v-else class="evo-row">
            {{ evolutionInfo }}
          </p>
          <template v-if="evolutionProgress">
            <div class="bar bar-sm" role="progressbar" :aria-valuenow="mon.lvl" aria-valuemin="0" :aria-valuemax="evolutionProgress.target" :aria-label="t('components.shlagemon.Detail.evolution')">
              <div
                class="bar-fill"
                :class="evolutionProgress.ready ? 'bg-emerald-500' : 'bg-brand'"
                :style="{ width: `${evolutionProgress.ratio * 100}%` }"
              />
            </div>
            <p class="text-xs text-gray-500 dark:text-gray-400">
              {{ evolutionProgress.ready
                ? t('components.shlagemon.Detail.evolveReady')
                : t('components.shlagemon.Detail.evolveProgress', { level: mon.lvl, target: evolutionProgress.target }) }}
            </p>
          </template>
          <UiCheckBox v-model="allowEvolution" class="flex items-center gap-2 text-sm">
            {{ t('components.shlagemon.Detail.allowEvolution') }}
          </UiCheckBox>
        </section>

        <section class="block-card">
          <h3 class="label">
            {{ t('components.shlagemon.Detail.heldItem') }}
          </h3>
          <div v-if="heldItem" class="flex items-center gap-2 text-sm">
            <WearableItemIcon :item="heldItem" class="h-8 w-8 shrink-0" />
            <span class="min-w-0 flex-1 truncate font-semibold">{{ t(heldItem.name) }}</span>
            <UiButton
              v-tooltip="t('components.shlagemon.Detail.unequipItemTooltip')"
              type="icon"
              size="sm"
              :aria-label="t('components.shlagemon.Detail.unequipItemTooltip')"
              @click="wearableItemStore.removeHolder(heldItem.id)"
            >
              <div i-carbon-trash-can />
            </UiButton>
          </div>
          <div v-else class="flex items-center justify-between gap-2 text-sm">
            <span class="text-gray-500 dark:text-gray-400">{{ t('components.shlagemon.Detail.noItem') }}</span>
            <UiButton
              size="sm"
              :title="t('components.shlagemon.Detail.equipItemTitle')"
              @click="openEquip"
            >
              <div i-carbon-add />
              {{ t('components.shlagemon.Detail.equip') }}
            </UiButton>
          </div>
        </section>

        <section class="block-card">
          <h3 class="label">
            {{ t('components.shlagemon.Detail.history') }}
          </h3>
          <dl class="grid grid-cols-2 gap-2 text-sm">
            <div>
              <dt class="text-xs text-gray-500 dark:text-gray-400">
                {{ t('components.shlagemon.Detail.firstCatchLabel') }}
              </dt>
              <dd class="font-semibold">
                {{ captureDate }}
              </dd>
            </div>
            <div>
              <dt class="text-xs text-gray-500 dark:text-gray-400">
                {{ t('components.shlagemon.Detail.obtainedLabel') }}
              </dt>
              <dd class="font-semibold tabular-nums">
                {{ t('components.shlagemon.Detail.obtainedTimes', { count: mon.captureCount }) }}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </div>

    <p class="mx-4 mb-4 rounded-xl bg-gray-100 p-3 text-sm text-gray-600 italic dark:bg-white/5 dark:text-gray-300">
      {{ t(mon.base.description) }}
    </p>

    <!-- Actions : toujours visibles en bas de la fiche -->
    <footer class="detail-actions sticky bottom-0 mt-auto flex items-center gap-2 bg-white px-4 py-3 dark:bg-gray-900">
      <UiButton type="danger" variant="outline" class="flex items-center gap-1" @click="requestRelease">
        <div i-carbon-trash-can />
        {{ t('components.shlagemon.Detail.release') }}
      </UiButton>
      <UiButton
        type="primary"
        class="flex flex-1 items-center justify-center gap-1"
        :disabled="isActive"
        @click="setActive"
      >
        <div :class="isActive ? 'i-carbon-checkmark' : 'i-carbon-star-filled'" />
        {{ isActive ? t('components.shlagemon.Detail.main') : t('components.shlagemon.Detail.setMain') }}
      </UiButton>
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
          <UiButton type="danger" class="flex items-center gap-1" @click="cancelRelease">
            <div i-carbon-close />
            {{ t('components.shlagemon.Detail.no') }}
          </UiButton>
        </div>
      </div>
    </UiModal>
  </div>
</template>

<style scoped>
.block-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  border-radius: 0.75rem;
  padding: 0.75rem;
  background: rgb(0 0 0 / 0.04);
}
.dark .block-card {
  background: rgb(255 255 255 / 0.05);
}
.label {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgb(107 114 128);
}
.dark .label {
  color: rgb(156 163 175);
}
.bar {
  height: 0.625rem;
  overflow: hidden;
  border-radius: 999px;
  background: rgb(0 0 0 / 0.1);
}
.dark .bar {
  background: rgb(255 255 255 / 0.12);
}
.bar-sm {
  height: 0.5rem;
}
.bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.3s ease;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  border-radius: 999px;
  padding: 0.125rem 0.625rem;
}
.evo-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2.75rem;
  border-radius: 0.5rem;
  padding: 0.25rem 0.75rem;
  font-size: 0.875rem;
  font-weight: 600;
  background: rgb(0 0 0 / 0.05);
}
.dark .evo-row {
  background: rgb(255 255 255 / 0.07);
}
button.evo-row:hover {
  background: rgb(0 0 0 / 0.09);
}
.dark button.evo-row:hover {
  background: rgb(255 255 255 / 0.12);
}
.detail-actions {
  border-top: 1px solid rgb(0 0 0 / 0.08);
}
.dark .detail-actions {
  border-top-color: rgb(255 255 255 / 0.1);
}
@media (prefers-reduced-motion: reduce) {
  .bar-fill {
    transition: none;
  }
}
</style>
