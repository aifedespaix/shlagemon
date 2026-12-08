<script setup lang="ts">
import { tierRank } from '~/data/lootbox/tiers'

/**
 * Fenêtre d'ouverture d'une boîte (ou de rejeu de la dernière ouverture).
 * Montée une fois pour toute l'app, pilotée par `useLootBoxModalStore`.
 */
const modal = useLootBoxModalStore()
const loot = useLootBoxStore()
const { t } = useI18n()
const titleId = useId()

/** Boîte en cours : retirée de la file dès le tirage, donc mémorisée ici. */
const current = computed(() => loot.pending.find(b => b.id === modal.boxId))
const tier = ref(loot.lastOpening?.tier ?? 'normal')
const replay = computed(() => (modal.isVisible && !modal.boxId)
  ? loot.lastOpening?.gifts
  : undefined)
/** Force un nouveau montage de l'animation à chaque ouverture. */
const run = ref(0)

watch(() => modal.isVisible, (visible) => {
  if (!visible)
    return
  run.value++
  tier.value = current.value?.tier ?? loot.lastOpening?.tier ?? 'normal'
})

function roll() {
  return modal.boxId
    ? loot.open(modal.boxId)
    : null
}

function openNext() {
  const next = loot.pending[0]
  if (next)
    modal.openBox(next.id)
  run.value++
  if (next)
    tier.value = next.tier
}
</script>

<template>
  <UiModal v-model="modal.isVisible" :aria-labelledby="titleId">
    <div class="flex flex-col gap-3">
      <header class="text-center">
        <h3 :id="titleId" class="text-lg font-bold">
          {{ t(`components.lootbox.tier.${tier}`) }}
        </h3>
        <p class="text-xs opacity-70">
          {{ t('components.lootbox.OpenModal.rank', { n: tierRank(tier) + 1 }) }}
        </p>
      </header>
      <LootboxOpenView :key="run" :tier="tier" :roll="roll" :replay="replay">
        <template #done>
          <UiButton v-if="loot.count > 0" variant="tonal" tone="brand" @click="openNext">
            {{ t('components.lootbox.OpenModal.next', { n: loot.count }) }}
          </UiButton>
          <UiButton variant="plain" tone="ok" size="lg" class="grow" @click="modal.close()">
            {{ t('components.lootbox.OpenModal.collect') }}
          </UiButton>
        </template>
      </LootboxOpenView>
    </div>
  </UiModal>
</template>
