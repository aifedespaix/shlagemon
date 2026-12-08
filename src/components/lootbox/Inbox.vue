<script setup lang="ts">
import { tierRank } from '~/data/lootbox/tiers'

/**
 * Boîtes à ouvrir, affichées en tête de l'inventaire. Ne rend rien tant
 * qu'il n'y a ni boîte en attente ni ouverture à revoir.
 */
const loot = useLootBoxStore()
const modal = useLootBoxModalStore()
const { t } = useI18n()
</script>

<template>
  <section v-if="loot.pending.length || loot.lastOpening" class="mx-2 mt-1 flex flex-col gap-1" :aria-label="t('components.lootbox.Inbox.title')">
    <ul v-if="loot.pending.length" class="m-0 flex flex-col list-none gap-1 p-0">
      <li
        v-for="box in loot.pending"
        :key="box.id"
        class="flex items-center gap-2 border-2 bg-white px-2 py-1 dark:bg-gray-900"
        :class="`loot-r${tierRank(box.tier)}`"
        style="border-color: var(--lc)"
      >
        <span class="size-10 flex-none">
          <LootboxBox :tier="box.tier" />
        </span>
        <span class="min-w-0 flex-1 text-sm font-bold">
          {{ t('components.lootbox.Inbox.box', { tier: t(`components.lootbox.tier.${box.tier}`) }) }}
          <span class="block text-xs font-normal opacity-70">{{ t(`components.lootbox.source.${box.source}`) }}</span>
        </span>
        <UiButton variant="plain" tone="brand" size="sm" @click="modal.openBox(box.id)">
          {{ t('components.lootbox.Inbox.open') }}
        </UiButton>
      </li>
    </ul>
    <UiButton
      v-if="loot.lastOpening"
      variant="ghost"
      tone="neutral"
      size="xs"
      class="self-start"
      @click="modal.replay()"
    >
      {{ t('components.lootbox.Inbox.replay') }}
    </UiButton>
  </section>
</template>
