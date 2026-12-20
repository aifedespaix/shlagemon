<script setup lang="ts">
import type { LootBoxEntry, LootTierId } from '~/type/lootbox'
import { lootTierIds, tierRank } from '~/data/lootbox/tiers'

/**
 * Gestionnaire de loot boxes : boîtes à ouvrir regroupées par niveau (la plus
 * rare en premier), ouverture d'une boîte ou de tout un niveau, « Tout ouvrir »
 * et rejeu de la dernière ouverture. Piloté par `useLootBoxManagerStore`.
 */
const manager = useLootBoxManagerStore()
const loot = useLootBoxStore()
const modal = useLootBoxModalStore()
const audio = useAudioStore()
const { t } = useI18n()

interface Group {
  tier: LootTierId
  boxes: LootBoxEntry[]
  /** Origines distinctes avec leur nombre de boîtes. */
  sources: { source: string, n: number }[]
}

const groups = computed<Group[]>(() => [...lootTierIds]
  .reverse()
  .map((tier) => {
    const boxes = loot.pending.filter(b => b.tier === tier)
    const counts = new Map<string, number>()
    for (const b of boxes)
      counts.set(b.source, (counts.get(b.source) ?? 0) + 1)
    return {
      tier,
      boxes,
      sources: [...counts].map(([source, n]) => ({ source, n })),
    }
  })
  .filter(g => g.boxes.length > 0))

function openOne(group: Group) {
  audio.playSynthSfx('lootGrab')
  modal.openBox(group.boxes[0].id)
}

function openGroup(group: Group) {
  if (group.boxes.length === 1)
    return openOne(group)
  audio.playSynthSfx('lootGrab')
  modal.openAll(group.boxes.map(b => b.id))
}

function openEverything() {
  audio.playSynthSfx('lootGrab')
  modal.openAll()
}

function replay() {
  modal.replay()
}
</script>

<template>
  <UiModal v-model="manager.isVisible" size="md" :title="t('components.lootbox.Manager.title')">
    <div class="flex flex-col gap-3">
      <template v-if="groups.length">
        <p class="m-0 text-sm opacity-70">
          {{ t('components.lootbox.Manager.summary', { n: loot.count }) }}
        </p>
        <ul class="m-0 flex flex-col list-none gap-2 p-0">
          <li
            v-for="g in groups"
            :key="g.tier"
            class="flex items-center gap-3 border-2 p-2"
            :class="`loot-r${tierRank(g.tier)}`"
            style="border-color: var(--lc); background: var(--ls)"
          >
            <span class="relative size-14 flex-none">
              <LootboxBox :tier="g.tier" />
              <span
                v-if="g.boxes.length > 1"
                class="absolute bottom-0 right-0 min-w-6 px-1 text-center text-xs font-extrabold leading-5"
                style="background: var(--lc); color: var(--loot-on)"
              >×{{ g.boxes.length }}</span>
            </span>
            <span class="min-w-0 flex-1">
              <b class="block text-base" style="color: var(--lc)">{{ t(`components.lootbox.tier.${g.tier}`) }}</b>
              <span class="block text-xs opacity-75">
                {{ g.sources.map(s => s.n > 1 ? `${t(`components.lootbox.source.${s.source}`)} ×${s.n}` : t(`components.lootbox.source.${s.source}`)).join(' · ') }}
              </span>
            </span>
            <span class="flex flex-none flex-col gap-1">
              <UiButton variant="plain" tone="brand" size="sm" @click="openOne(g)">
                {{ t('components.lootbox.Manager.open') }}
              </UiButton>
              <UiButton v-if="g.boxes.length > 1" variant="ghost" tone="neutral" size="xs" @click="openGroup(g)">
                {{ t('components.lootbox.Manager.openGroup', { n: g.boxes.length }) }}
              </UiButton>
            </span>
          </li>
        </ul>
      </template>
      <div v-else class="flex flex-col items-center gap-2 py-6 text-center">
        <span class="i-carbon-gift text-4xl opacity-40" aria-hidden="true" />
        <p class="m-0 text-sm opacity-70">
          {{ t('components.lootbox.Manager.empty') }}
        </p>
      </div>
      <UiButton v-if="loot.lastOpening" variant="ghost" tone="neutral" size="sm" class="self-start" @click="replay">
        {{ t('components.lootbox.Manager.replay') }}
      </UiButton>
    </div>
    <template v-if="loot.count > 1" #footer>
      <UiButton variant="plain" tone="brand" size="lg" class="w-full" @click="openEverything">
        {{ t('components.lootbox.Manager.openAll', { n: loot.count }) }}
      </UiButton>
    </template>
  </UiModal>
</template>
