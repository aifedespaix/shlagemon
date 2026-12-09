<script setup lang="ts">
import { tierRank } from '~/data/lootbox/tiers'

/**
 * Onglet « Boîtes » de l'inventaire : les boîtes à ouvrir (liste défilante),
 * « Tout ouvrir » dès qu'il y en a deux, et le rejeu de la dernière ouverture.
 */
const loot = useLootBoxStore()
const modal = useLootBoxModalStore()
const audio = useAudioStore()
const { t } = useI18n()

function open(id: string) {
  audio.playSynthSfx('lootGrab')
  modal.openBox(id)
}
</script>

<template>
  <section class="h-full min-h-0 flex flex-col gap-1 px-1" :aria-label="t('components.lootbox.Inbox.title')">
    <div v-if="loot.pending.length > 1 || loot.lastOpening" class="flex flex-wrap items-center gap-1">
      <UiButton
        v-if="loot.pending.length > 1"
        variant="plain"
        tone="brand"
        size="sm"
        class="grow"
        @click="modal.openAll()"
      >
        {{ t('components.lootbox.Inbox.openAll', { n: loot.pending.length }) }}
      </UiButton>
      <UiButton
        v-if="loot.lastOpening"
        variant="ghost"
        tone="neutral"
        size="xs"
        @click="modal.replay()"
      >
        {{ t('components.lootbox.Inbox.replay') }}
      </UiButton>
    </div>
    <ul v-if="loot.pending.length" class="tiny-scrollbar m-0 min-h-0 flex flex-1 flex-col list-none gap-1 overflow-x-hidden overflow-y-auto p-0">
      <li
        v-for="box in loot.pending"
        :key="box.id"
        class="flex flex-none items-center gap-2 border-2 bg-white px-2 py-1 dark:bg-gray-900"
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
        <UiButton variant="plain" tone="brand" size="sm" @click="open(box.id)">
          {{ t('components.lootbox.Inbox.open') }}
        </UiButton>
      </li>
    </ul>
    <p v-else class="m-0 p-3 text-center text-sm opacity-60">
      {{ t('components.lootbox.Inbox.empty') }}
    </p>
  </section>
</template>
