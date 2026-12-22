<script setup lang="ts">
import AnimatedNumber from '~/components/ui/AnimatedNumber.vue'
import { formatExact } from '~/utils/formatCompact'

withDefaults(defineProps<{ compact?: boolean }>(), { compact: false })
const game = useGameStore()
const dex = useShlagedexStore()
const inventory = useInventoryStore()
const ballStore = useBallStore()
const player = usePlayerStore()
const disease = useDiseaseStore()

const showBonus = ref(false)
const { t, locale } = useI18n()

function exact(currency: 'shlagidolar' | 'shlagidiamond' | 'shlagpur', amount: number) {
  return `${t(`components.ui.CurrencyAmount.${currency}`)} : ${formatExact(amount, locale.value)}`
}

const currentBallCount = computed(() => ballStore.current
  ? inventory.items[ballStore.current] ?? 0
  : 0)
const quests = useQuests()
</script>

<template>
  <div
    class="inline-flex items-center font-mono"
    :class="compact
      ? 'min-w-0 flex-1 justify-evenly gap-1 text-xs sm:justify-start sm:gap-2 sm:text-sm'
      : 'w-full justify-around gap-3 rounded bg-white p-1 text-xs dark:bg-gray-900 sm:text-sm'"
  >
    <span v-if="player.pseudo" class="min-w-0 items-center gap-1 font-bold" :class="compact ? 'hidden lg:flex' : 'flex'">
      <span class="flex flex-col leading-tight">
        {{ player.pseudo }}
        <span v-if="quests.store.activeTitle && !compact" class="text-[10px] font-normal opacity-70">{{ t(`data.quests.titles.${quests.store.activeTitle}`) }}</span>
      </span>
      <div
        v-if="disease.active"
        v-tooltip="t('components.panel.PlayerInfos.sick', { n: disease.remaining })"
        class="i-mdi:emoticon-sick text-red-500"
      />
    </span>
    <BarDrunkChip />
    <UiStatChip :tooltip="exact('shlagidolar', game.shlagidolar)">
      <UiCurrencyAmount :amount="game.shlagidolar" currency="shlagidolar" compact no-tooltip />
    </UiStatChip>
    <UiStatChip :tooltip="exact('shlagidiamond', game.shlagidiamond)">
      <UiCurrencyAmount :amount="game.shlagidiamond" currency="shlagidiamond" compact no-tooltip />
    </UiStatChip>
    <span v-if="game.shlagpur > 0" :class="compact ? 'hidden sm:contents' : 'contents'">
      <UiStatChip :tooltip="exact('shlagpur', game.shlagpur)">
        <UiCurrencyAmount :amount="game.shlagpur" currency="shlagpur" compact no-tooltip />
      </UiStatChip>
    </span>
    <span :class="compact ? 'hidden min-[420px]:contents' : 'contents'">
      <UiStatChip :tooltip="`${t('components.panel.PlayerInfos.averageLevel')} : ${formatExact(dex.averageLevel, locale, 1)}`">
        <IconXp class="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        <AnimatedNumber :value="Number(dex.averageLevel.toFixed(1))" :precision="1" />
      </UiStatChip>
    </span>
    <span :class="compact ? 'hidden min-[380px]:contents' : 'contents'">
      <UiStatChip
        action
        :tooltip="`${t('components.panel.PlayerInfos.bonus')} : ${dex.bonusPercent >= 0 ? '+' : ''}${formatExact(dex.bonusPercent, locale, 1)} %`"
        @click="showBonus = true"
      >
        <IconBonus class="h-3.5 w-3.5 sm:h-4 sm:w-4" />
        <span :class="{ 'text-red-600 dark:text-red-400': dex.bonusPercent < 0 }">{{ dex.bonusPercent < 0 ? '' : '+' }}<AnimatedNumber :value="Math.round(dex.bonusPercent)" compact :locale="locale" />%</span>
      </UiStatChip>
    </span>
    <UiModal v-model="showBonus">
      <PanelBonusDetails />
    </UiModal>
    <UiStatChip
      action
      :tooltip="`${t('components.panel.PlayerInfos.balls')} : ${formatExact(currentBallCount, locale)}`"
      :label="t('components.panel.PlayerInfos.changeBall')"
      @click="ballStore.open()"
    >
      <BallIcon
        :ball="ballStore.current"
        :label="t('components.panel.PlayerInfos.ballAlt')"
        class="h-3.5 w-3.5 sm:h-4 sm:w-4"
      />
      <AnimatedNumber :value="currentBallCount" compact :locale="locale" />
    </UiStatChip>
  </div>
</template>
