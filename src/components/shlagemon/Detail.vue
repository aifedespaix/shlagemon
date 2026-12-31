<script setup lang="ts">
import type { DexInfoLive } from '~/stores/dexInfoModal'
import type { DexShlagemon } from '~/type/shlagemon'
import { xpForLevel } from '~/utils/dexFactory'

/**
 * Fiche d'un Shlagémon possédé, affichée dans un `UiModal` (le parent fournit le
 * gabarit et la croix). PC : trois colonnes (identité, combat, progression).
 * Mobile : en-tête fixe (photo, nom, état, jauges) puis trois onglets (Essentiel,
 * Équipement, Histoire) qu'on change en touchant ou en balayant. Les actions restent
 * collées en bas. Les sections sont des sous-composants partagés avec la fiche de
 * combat (`FightInfo`).
 */
const props = defineProps<{
  mon: DexShlagemon | null
  /** Ouverte depuis un combat : même fiche, seul le relâchement est refusé. */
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
/** Combat de dresseur, duel, dialogue : la fiche se lit, rien ne s'y change. */
const featureLock = useFeatureLockStore()
const readOnly = computed(() => featureLock.isShlagedexLocked)
/** Ouverte depuis un combat : le Shlagémon engagé ne peut pas être relâché en plein combat. */
const releaseBlocked = computed(() => !!props.fight)
/** Le dernier Shlagémon ne peut pas être relâché (plus aucun combat possible). */
const isLastOne = computed(() => store.shlagemons.length <= 1)
const isSick = computed(() => disease.active && isActive.value)
const isMaxLevel = computed(() => (props.mon?.lvl ?? 0) >= MAX_LEVEL.value)
const hpNow = computed(() => props.live
  ? props.live().hp
  : props.mon?.hpCurrent ?? 0)
const hpMaxNow = computed(() => props.live
  ? props.live().maxHp
  : props.mon?.hp ?? 0)
const xpMax = computed(() => xpForLevel(props.mon?.lvl ?? 1))

const fatigue = useFatigueStore()

const isWide = useMediaQuery('(min-width: 640px)')
const TABS = ['essential', 'equipment', 'story'] as const
const tab = ref(0)
const pager = ref<HTMLElement | null>(null)
const fatigueLevel = computed(() => props.mon
  ? Math.round(fatigue.levelOf(props.mon))
  : 0)
const fatigueTone = computed(() => {
  if (props.mon && fatigue.exhausted(props.mon))
    return 'bg-red-600'
  return fatigueLevel.value >= 60
    ? 'bg-amber-500'
    : 'bg-emerald-600'
})
const hpRatio = computed(() => hpMaxNow.value > 0
  ? hpNow.value / hpMaxNow.value
  : 0)
const hpTone = computed(() => {
  if (hpRatio.value <= 0.25)
    return 'bg-red-500'
  return hpRatio.value <= 0.5
    ? 'bg-amber-500'
    : 'bg-emerald-500'
})
const xpRatio = computed(() => isMaxLevel.value
  ? 1
  : Math.min(1, (props.mon?.xp ?? 0) / Math.max(1, xpMax.value)))

/** Le balayage horizontal (scroll-snap) met à jour l'onglet actif. */
function onPagerScroll() {
  const el = pager.value
  if (el && el.clientWidth > 0)
    tab.value = Math.round(el.scrollLeft / el.clientWidth)
}
function goTab(i: number) {
  tab.value = i
  pager.value?.scrollTo({ left: i * pager.value.clientWidth, behavior: 'smooth' })
}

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
    usePrincipalChangeStore().request(props.mon, () => emit('active'))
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
  <div v-if="mon" class="detail h-full min-h-0 flex flex-col">
    <!-- ================= PC : trois colonnes ================= -->
    <div v-if="isWide" class="grid grid-cols-[18.5rem_minmax(0,1fr)_minmax(0,1fr)] min-h-0 flex-1 divide-x divide-gray-200 dark:divide-white/10">
      <div class="tiny-scrollbar flex flex-col gap-3 overflow-y-auto pb-4">
        <ShlagemonDetailHeader :mon="mon">
          <UiCheckBox v-if="developer.debug" v-model="shinyOverride" class="flex items-center gap-1 text-xs">
            {{ t('components.shlagemon.Detail.debug.shiny') }}
          </UiCheckBox>
        </ShlagemonDetailHeader>
        <div class="flex flex-col gap-3 px-4">
          <ShlagemonDetailVisual :mon="mon">
            <ShlagemonDetailStatus :mon="mon" :is-active="isActive" :is-sick="isSick" :activity-text="activity?.text" />
          </ShlagemonDetailVisual>
          <div v-if="mon.ultraUnlocked && !readOnly" class="flex items-center justify-between gap-3 border border-violet-500/40 rounded-xl bg-violet-500/10 px-3 py-2 text-sm">
            <span class="font-semibold">{{ t('components.shlagemon.Detail.ultraForm') }}</span>
            <UiButton size="sm" :type="mon.isUltra ? 'valid' : 'default'" :variant="mon.isUltra ? 'solid' : 'outline'" :aria-pressed="!!mon.isUltra" @click="toggleUltra">
              {{ mon.isUltra ? t('components.shlagemon.Detail.ultraOn') : t('components.shlagemon.Detail.ultraOff') }}
            </UiButton>
          </div>
          <ShlagemonDetailLineage :mon="mon" />
          <ShlagemonDetailStory :mon="mon" />
          <p class="rounded-xl bg-gray-100 p-3 text-sm text-gray-600 italic dark:bg-white/5 dark:text-gray-300">
            {{ t(mon.base.description) }}
          </p>
        </div>
      </div>
      <div class="tiny-scrollbar flex flex-col gap-3 overflow-y-auto p-4">
        <h3 class="col-title">
          {{ t('components.shlagemon.Detail.colCombat') }}
        </h3>
        <ShlagemonDetailVitals :hp="hpNow" :hp-max="hpMaxNow" :xp="mon.xp" :xp-max="xpMax" :max-level="isMaxLevel" />
        <ShlagemonFatigueBar :mon="mon" always />
        <ShlagemonInnButton v-if="fatigue.exhausted(mon) && !readOnly" />
        <ShlagemonDetailStatBars :mon="mon" show-implants />
      </div>
      <div class="tiny-scrollbar flex flex-col gap-3 overflow-y-auto p-4 pt-14">
        <h3 class="col-title -mt-10">
          {{ t('components.shlagemon.Detail.colProgress') }}
        </h3>
        <ShlagemonDetailEvolution :mon="mon" :editable="!readOnly" />
        <ShlagemonDetailHeldItem :mon="mon" :editable="!readOnly" always />
        <ShlagemonDetailUseItem v-if="!readOnly" :mon="mon" />
        <MultiExpDetailAction v-if="!readOnly" :mon="mon" />
        <ShlagemonXpLockToggle v-if="!readOnly" :mon="mon" />
        <ShlagemonFinishToggle v-if="!readOnly" :mon="mon" />
        <ShlagemonDetailHistory :mon="mon" />
      </div>
    </div>

    <!-- ================= Mobile : en-tête fixe + onglets ================= -->
    <template v-else>
      <div class="flex shrink-0 items-center gap-1 pl-4 pt-1">
        <ShlagemonCardTrigger :mon="mon" class="h-20 w-20 flex shrink-0 items-center justify-center rounded-xl bg-gray-100 p-1.5 dark:bg-white/5">
          <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="h-full object-contain" />
        </ShlagemonCardTrigger>
        <ShlagemonDetailHeader :mon="mon" class="min-w-0 flex-1">
          <UiCheckBox v-if="developer.debug" v-model="shinyOverride" class="flex items-center gap-1 text-xs">
            {{ t('components.shlagemon.Detail.debug.shiny') }}
          </UiCheckBox>
        </ShlagemonDetailHeader>
      </div>
      <ul class="flex shrink-0 flex-wrap gap-1.5 px-4 pb-2 text-xs font-semibold empty:hidden">
        <ShlagemonDetailStatus :mon="mon" :is-active="isActive" :is-sick="isSick" :activity-text="activity?.text" />
      </ul>
      <div class="grid grid-cols-3 shrink-0 gap-3 px-4 pb-2 text-[0.65rem] text-gray-500 font-bold tracking-wide uppercase dark:text-gray-400">
        <div class="flex flex-col gap-1">
          <span class="flex justify-between"><span>{{ t('components.shlagemon.Detail.hp') }}</span><span class="text-gray-900 tabular-nums dark:text-gray-100"><UiNum :value="hpNow" /></span></span>
          <ShlagemonDetailBar small :ratio="hpRatio" :color="hpTone" :now="hpNow" :max="hpMaxNow" :label="t('components.shlagemon.Detail.hp')" />
        </div>
        <div class="flex flex-col gap-1">
          <span class="flex justify-between"><span>{{ t('components.shlagemon.Detail.xpShort') }}</span><span class="text-gray-900 tabular-nums dark:text-gray-100">{{ Math.round(xpRatio * 100) }} %</span></span>
          <ShlagemonDetailBar small :ratio="xpRatio" color="bg-violet-500" :label="t('components.shlagemon.Detail.xp')" />
        </div>
        <div class="flex flex-col gap-1">
          <span class="flex justify-between"><span>{{ t('components.shlagemon.Detail.fatigueShort') }}</span><span class="text-gray-900 tabular-nums dark:text-gray-100">{{ fatigueLevel }} %</span></span>
          <ShlagemonDetailBar small :ratio="fatigueLevel / 100" :color="fatigueTone" :label="t('components.shlagemon.Detail.fatigueShort')" />
        </div>
      </div>
      <div class="flex shrink-0 border-b border-gray-200 px-2 dark:border-white/10" role="tablist">
        <button
          v-for="(k, i) in TABS"
          :id="`detail-tab-${k}`"
          :key="k"
          type="button"
          role="tab"
          :aria-selected="tab === i"
          class="min-h-11 flex-1 border-b-3 px-2 text-sm font-semibold transition-colors"
          :class="tab === i ? 'border-brand text-brand-ink' : 'border-transparent text-gray-500 dark:text-gray-400'"
          @click="goTab(i)"
        >
          {{ t(`components.shlagemon.Detail.tab.${k}`) }}
        </button>
      </div>
      <div ref="pager" class="pager min-h-0 flex flex-1" @scroll.passive="onPagerScroll">
        <section class="page" role="tabpanel" aria-labelledby="detail-tab-essential">
          <ShlagemonDetailStatBars :mon="mon" show-implants />
          <ShlagemonDetailLineage :mon="mon" />
          <ShlagemonDetailEvolution :mon="mon" :editable="!readOnly" />
          <div v-if="mon.ultraUnlocked && !readOnly" class="flex items-center justify-between gap-3 border border-violet-500/40 rounded-xl bg-violet-500/10 px-3 py-2 text-sm">
            <span class="font-semibold">{{ t('components.shlagemon.Detail.ultraForm') }}</span>
            <UiButton size="sm" :type="mon.isUltra ? 'valid' : 'default'" :variant="mon.isUltra ? 'solid' : 'outline'" :aria-pressed="!!mon.isUltra" @click="toggleUltra">
              {{ mon.isUltra ? t('components.shlagemon.Detail.ultraOn') : t('components.shlagemon.Detail.ultraOff') }}
            </UiButton>
          </div>
        </section>
        <section class="page" role="tabpanel" aria-labelledby="detail-tab-equipment">
          <ShlagemonDetailHeldItem :mon="mon" :editable="!readOnly" always />
          <ShlagemonDetailUseItem v-if="!readOnly" :mon="mon" />
          <MultiExpDetailAction v-if="!readOnly" :mon="mon" />
          <ShlagemonXpLockToggle v-if="!readOnly" :mon="mon" />
          <ShlagemonFinishToggle v-if="!readOnly" :mon="mon" />
        </section>
        <section class="page" role="tabpanel" aria-labelledby="detail-tab-story">
          <ShlagemonDetailHistory :mon="mon" />
          <ShlagemonDetailStory :mon="mon" />
          <p class="rounded-xl bg-gray-100 p-3 text-sm text-gray-600 italic dark:bg-white/5 dark:text-gray-300">
            {{ t(mon.base.description) }}
          </p>
        </section>
      </div>
      <div class="flex shrink-0 justify-center gap-1.5 pt-1" aria-hidden="true">
        <span v-for="(k, i) in TABS" :key="k" class="h-1.5 rounded-full transition-all" :class="tab === i ? 'w-4 bg-brand' : 'w-1.5 bg-gray-300 dark:bg-white/20'" />
      </div>
    </template>

    <!-- Actions : toujours visibles en bas de la fiche -->
    <p v-if="readOnly" class="flex shrink-0 items-center justify-center gap-2 border-t border-gray-200 px-4 py-3 text-center text-sm text-gray-600 dark:border-white/10 dark:text-gray-300" data-test="detail-read-only">
      <span class="i-carbon-locked shrink-0" aria-hidden="true" />
      {{ t('components.shlagemon.Detail.readOnly') }}
    </p>
    <footer v-else class="flex shrink-0 flex-wrap items-center gap-2 border-t border-gray-200 bg-white px-4 py-3 dark:border-white/10 dark:bg-gray-900">
      <UiButton
        type="danger"
        variant="outline"
        class="flex items-center gap-1"
        :disabled="releaseBlocked || isLastOne"
        :title="releaseBlocked ? t('components.shlagemon.Detail.releaseFight') : isLastOne ? t('components.shlagemon.Detail.lastOne') : undefined"
        @click="showConfirm = true"
      >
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
      <p v-if="releaseBlocked" class="basis-full text-center text-xs opacity-70">
        {{ t('components.shlagemon.Detail.releaseFight') }}
      </p>
      <p v-if="isLastOne" class="basis-full text-center text-xs opacity-70">
        {{ t('components.shlagemon.Detail.lastOne') }}
      </p>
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
.col-title {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(107 114 128);
}
.dark .col-title {
  color: rgb(156 163 175);
}
.pager {
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}
.pager::-webkit-scrollbar {
  display: none;
}
.page {
  flex: 0 0 100%;
  min-width: 0;
  scroll-snap-align: start;
  overflow-y: auto;
  padding: 0.75rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
</style>
