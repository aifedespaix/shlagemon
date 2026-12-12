<script setup lang="ts">
import type { PcGameId } from '~/data/pc/games'
import { pcGames } from '~/data/pc/games'

/**
 * Line shown once a PC game is won: the loot boxes added to the inventory,
 * with a button to open one right away, or a reminder that the level already
 * paid today.
 */
const props = defineProps<{
  game: PcGameId
  /** Boxes given by this win: empty when the level already paid today. */
  boxes: readonly string[]
}>()

const { t } = useI18n()
const modal = useLootBoxModalStore()
const loot = useLootBoxStore()
/** Boîtes de cette victoire pas encore ouvertes (le bouton disparaît ensuite). */
const openable = computed(() => props.boxes.filter(id => loot.pending.some(b => b.id === id)))
const tier = computed(() => pcGames[props.game].tier)
</script>

<template>
  <div class="flex flex-wrap items-center justify-center gap-2" role="status">
    <template v-if="boxes.length">
      <span class="inline-block size-8">
        <LootboxBox :tier="tier" />
      </span>
      <span class="text-sm font-bold">{{ t('components.pc.game.Reward.won', { n: boxes.length }, boxes.length) }}</span>
      <UiButton v-if="openable.length" variant="plain" tone="ok" size="sm" native-type="button" @click="modal.openBox(openable[0])">
        {{ t('components.pc.game.Reward.open') }}
      </UiButton>
    </template>
    <span v-else class="text-xs text-gray-600 dark:text-gray-300">{{ t('components.pc.game.Reward.taken') }}</span>
  </div>
</template>
