<script setup lang="ts">
import { tierRank } from '~/data/lootbox/tiers'

/**
 * Fenêtre d'ouverture d'une boîte (ou de rejeu de la dernière ouverture).
 * Montée une fois pour toute l'app, pilotée par `useLootBoxModalStore`.
 */
const modal = useLootBoxModalStore()
const loot = useLootBoxStore()
const manager = useLootBoxManagerStore()
const { t } = useI18n()

/** Boîte en cours : retirée de la file dès le tirage, donc mémorisée ici. */
const current = computed(() => loot.pending.find(b => b.id === modal.boxId))
const tier = ref(loot.lastOpening?.tier ?? 'normal')
const replay = computed(() => (modal.isVisible && !modal.boxId && !modal.batch)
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

// Plus rien à ouvrir : le gestionnaire resté dessous serait une fenêtre vide
// de plus à fermer. Un rejeu demandé depuis lui, lui, y revient.
watch(() => modal.isVisible, (visible) => {
  if (!visible && (modal.boxId || modal.batch) && !loot.count)
    manager.close()
})

function roll() {
  return modal.boxId
    ? loot.open(modal.boxId)
    : null
}

function collect() {
  useAudioStore().playSynthSfx('lootCollect')
  modal.close()
}

function openNext() {
  const next = loot.pending[0]
  if (next) {
    useAudioStore().playSynthSfx('lootGrab')
    modal.openBox(next.id)
  }
  run.value++
  if (next)
    tier.value = next.tier
}
</script>

<template>
  <UiModal v-model="modal.isVisible" guard-taps :title="modal.batch ? t('components.lootbox.Recap.title') : t(`components.lootbox.tier.${tier}`)">
    <LootboxRecap v-if="modal.batch && loot.lastBatch" :key="run" :openings="loot.lastBatch">
      <template #done>
        <UiButton variant="plain" tone="ok" size="lg" class="grow" @click="collect">
          {{ t('components.lootbox.OpenModal.collect') }}
        </UiButton>
      </template>
    </LootboxRecap>
    <div v-else class="flex flex-col gap-3">
      <p class="text-center text-xs opacity-70 -mt-1">
        {{ t('components.lootbox.OpenModal.rank', { n: tierRank(tier) + 1 }) }}
      </p>
      <LootboxOpenView :key="run" :tier="tier" :roll="roll" :replay="replay">
        <template #done>
          <UiButton v-if="loot.count > 0" variant="tonal" tone="brand" @click="openNext">
            {{ t('components.lootbox.OpenModal.next', { n: loot.count }) }}
          </UiButton>
          <UiButton variant="plain" tone="ok" size="lg" class="grow" @click="collect">
            {{ t('components.lootbox.OpenModal.collect') }}
          </UiButton>
        </template>
      </LootboxOpenView>
    </div>
  </UiModal>
</template>
