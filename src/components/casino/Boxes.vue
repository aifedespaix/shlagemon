<script setup lang="ts">
import type { CasinoBoxTier } from '~/utils/casino/economy'
import { BOX_CAPS, BOX_DAY_CAP, BOX_PRICES, BOX_TIERS } from '~/utils/casino/economy'

/** Boîtes vendues au guichet : prix en jetons, quotas du jour affichés. */
defineEmits<{ (e: 'goCounter'): void }>()
const sfx = usePcSfx()
const casino = useCasinoStore()
const { t } = useI18n()
casino.rollDay()

const TONES: Record<CasinoBoxTier, string> = {
  normal: 'border-gray-300 dark:border-gray-600',
  rare: 'border-sky-400',
  epic: 'border-violet-500',
}
const last = ref<CasinoBoxTier | null>(null)

function buy(tier: CasinoBoxTier) {
  if (casino.buyBox(tier)) {
    last.value = tier
    sfx.play('czBuy')
  }
  else {
    sfx.play('czDeny')
  }
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <p class="text-sm">
      {{ t('components.casino.Boxes.intro', { used: casino.boxesToday, max: BOX_DAY_CAP }) }}
    </p>
    <div class="grid gap-3" md="grid-cols-3">
      <article
        v-for="tier in BOX_TIERS"
        :key="tier"
        class="box grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 border-2 rounded-2xl bg-white p-3 md:flex md:flex-col md:items-stretch md:gap-2 dark:bg-gray-800"
        :class="TONES[tier]"
      >
        <header class="col-span-2 flex items-center gap-2">
          <span class="i-mdi:gift h-8 w-8" aria-hidden="true" />
          <h3 class="font-bold">
            {{ t(`components.casino.Boxes.tier.${tier}`) }}
          </h3>
        </header>
        <p class="col-span-2 flex-1 text-xs text-gray-600 dark:text-gray-300">
          {{ t(`components.casino.Boxes.contents.${tier}`) }}
        </p>
        <p class="col-start-1 text-lg font-bold tabular-nums">
          {{ BOX_PRICES[tier] }} <span class="text-sm font-normal">{{ t('components.casino.Boxes.chips') }}</span>
        </p>
        <p class="col-start-1 text-xs text-gray-600 dark:text-gray-300">
          {{ t('components.casino.Boxes.left', { n: casino.boxLeft(tier), max: BOX_CAPS[tier] }) }}
        </p>
        <UiButton
          v-if="casino.chips >= BOX_PRICES[tier] || casino.boxLeft(tier) === 0"
          type="primary"
          class="buy"
          :disabled="casino.boxLeft(tier) === 0"
          @click="buy(tier)"
        >
          {{ casino.boxLeft(tier) === 0 ? t('components.casino.Boxes.soldOut') : t('components.casino.Boxes.buy') }}
        </UiButton>
        <UiButton v-else variant="outline" class="buy max-w-40" @click="sfx.play('czDeny'); $emit('goCounter')">
          {{ t('components.casino.Boxes.missing', { n: BOX_PRICES[tier] - casino.chips }) }}
        </UiButton>
      </article>
    </div>
    <p v-if="last" class="rounded-xl bg-emerald-50 p-2 text-sm dark:bg-emerald-950/50" role="status">
      {{ t('components.casino.Boxes.bought', { tier: t(`components.casino.Boxes.tier.${last}`) }) }}
    </p>
    <p class="text-xs text-gray-500 dark:text-gray-400">
      {{ t('components.casino.Boxes.note') }}
    </p>
  </div>
</template>

<style scoped>
@media (max-width: 767px) {
  .box .buy {
    grid-column: 2;
    grid-row: 3 / span 2;
    min-width: 7rem;
  }
}
</style>
