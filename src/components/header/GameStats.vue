<script setup lang="ts">
import type { HeaderStatId } from '~/stores/headerStats'
import { MAX_HEADER_FAVORITES } from '~/stores/headerStats'

/**
 * « Ta partie » : toutes les valeurs, à quoi elles servent, et le choix des
 * favoris de la barre du haut (dans l'ordre où on les touche).
 */
const show = defineModel<boolean>({ required: true })

const { available } = useHeaderStats()
const prefs = useHeaderStatsStore()
const player = usePlayerStore()
const bar = useBarStore()
const disease = useDiseaseStore()
const { t } = useI18n()

const full = ref(false)
watch(show, () => (full.value = false))

const groups = computed(() => (['money', 'progress'] as const).map(id => ({
  id,
  stats: available.value.filter(s => s.group === id),
})))

const shownCount = computed(() => available.value.filter(s => prefs.favorites.includes(s.id)).length)

/** Rang affiché : celui parmi les favoris visibles. */
function rank(id: HeaderStatId) {
  return prefs.favorites.filter(f => available.value.some(s => s.id === f)).indexOf(id) + 1
}

function toggle(id: HeaderStatId) {
  full.value = !prefs.toggle(id)
}

const showBonus = ref(false)
const room = useRoomStore()
const drunkTime = computed(() => {
  const seconds = bar.drunkSecondsLeft
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
})
</script>

<template>
  <UiModal v-model="show" size="sm" :title="t('components.header.GameStats.title')">
    <div class="flex flex-col gap-3 text-left">
      <p class="text-xs text-gray-600 dark:text-gray-300">
        <span v-if="player.pseudo" class="font-bold">{{ player.pseudo }}, {{ t(`components.room.Modal.titles.${room.title}`) }} · </span>
        {{ t('components.header.GameStats.hint', { n: shownCount, max: MAX_HEADER_FAVORITES }) }}
      </p>
      <p
        v-if="full"
        role="status"
        class="sticky top-0 z-1 rounded-lg bg-orange-100 px-3 py-2 text-xs text-orange-800 font-bold dark:bg-orange-950 dark:text-orange-200"
      >
        {{ t('components.header.GameStats.full', { max: MAX_HEADER_FAVORITES }) }}
      </p>

      <section v-for="group in groups" :key="group.id">
        <h3 class="mb-1 text-xs font-bold tracking-wider uppercase opacity-60">
          {{ t(`components.header.GameStats.${group.id}`) }}
        </h3>
        <button
          v-for="stat in group.stats"
          :key="stat.id"
          type="button"
          class="grid grid-cols-[24px_1fr_auto_28px] min-h-14 w-full cursor-pointer items-center gap-x-2.5 border-t border-gray-200 py-2 text-left outline-none dark:border-gray-700 focus-visible:ring-2 focus-visible:ring-brand-500"
          :aria-pressed="prefs.favorites.includes(stat.id)"
          :data-test="`header-fav-${stat.id}`"
          @click="toggle(stat.id)"
        >
          <HeaderStatIcon :id="stat.id" class="h-5.5 w-5.5" />
          <span class="min-w-0 text-sm font-bold">{{ t(`components.header.GameStats.stats.${stat.id}.name`) }}</span>
          <span
            class="text-right text-sm font-bold font-mono tabular-nums"
            :class="stat.negative ? 'text-red-600 dark:text-red-400' : ''"
          >{{ stat.exact }}</span>
          <span
            class="h-7 w-7 flex items-center justify-center rounded-lg text-xs font-bold"
            :class="rank(stat.id) ? 'bg-brand text-brand-on' : 'bg-black/5 text-gray-500 dark:bg-white/10 dark:text-gray-400'"
            aria-hidden="true"
          >
            <span v-if="rank(stat.id)">{{ rank(stat.id) }}</span>
            <span v-else class="i-carbon-star" />
          </span>
          <span class="col-start-2 col-end-5 text-xs leading-snug opacity-70">
            {{ t(`components.header.GameStats.stats.${stat.id}.help`) }}
          </span>
        </button>
      </section>

      <section v-if="bar.drunkLevel > 0 || disease.active" class="flex flex-col gap-2">
        <h3 class="text-xs font-bold tracking-wider uppercase opacity-60">
          {{ t('components.header.GameStats.effects') }}
        </h3>
        <p v-if="bar.drunkLevel > 0" class="flex items-center gap-2 text-sm">
          <span class="i-game-icons:beer-stein shrink-0 text-amber-500" aria-hidden="true" />
          {{ t('components.bar.DrunkChip.tooltip', { level: t(`components.bar.DrunkChip.levels.${bar.drunkLevel}`), time: drunkTime }) }}
        </p>
        <p v-if="disease.active" class="flex items-center gap-2 text-sm">
          <span class="i-mdi:emoticon-sick shrink-0 text-red-500" aria-hidden="true" />
          {{ t('components.header.Wallet.sick', { n: disease.remaining }) }}
        </p>
      </section>

      <UiButton variant="outline" tone="neutral" block @click="showBonus = true">
        {{ t('components.header.GameStats.bonusDetails') }}
      </UiButton>
    </div>
  </UiModal>

  <UiModal v-model="showBonus">
    <PanelBonusDetails />
  </UiModal>
</template>
