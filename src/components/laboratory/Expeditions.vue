<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import type { ExpeditionTierId } from '~/utils/laboratoryExpedition'
import { storeToRefs } from 'pinia'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { toast } from '~/modules/toast'
import { useLaboratoryExpeditionStore } from '~/stores/laboratoryExpedition'
import { formatCountdown } from '~/utils/egg'
import { canSend, expeditionShlagpur, expeditionTierIds, expeditionTiers, WAVE_EXPEDITION_BOOST_MS } from '~/utils/laboratoryExpedition'
import { weeklyType } from '~/utils/laboratoryWeekly'

const open = defineModel<boolean>({ required: true })
const { t } = useI18n()
const dex = useShlagedexStore()
const lab = useLaboratoryStore()
const store = useLaboratoryExpeditionStore()
const { expeditions, freeSlots } = storeToRefs(store)

const tierId = ref<ExpeditionTierId>('short')
const picking = ref(false)
const week = computed(() => shlagemonTypes[weeklyType()])
const tier = computed(() => expeditionTiers[tierId.value])
const busyIds = computed(() => dex.shlagemons.filter(m => m.busy || !canSend(tier.value, m.lvl)).map(m => m.id))

function monOf(id: string) {
  return dex.shlagemons.find(m => m.id === id)
}

function onPick(mon: DexShlagemon) {
  if (!store.start(tierId.value, mon.id))
    return
  picking.value = false
}

function onCollect(id: string) {
  const loot = store.collect(id)
  if (loot)
    toast.success(t('components.laboratory.Expeditions.collected', { shlagpur: loot.shlagpur }), { category: 'money', level: 0, pop: true })
}
</script>

<template>
  <UiModal v-model="open" :title="t('components.laboratory.Expeditions.title')" size="md">
    <div class="flex flex-col gap-4 text-sm">
      <section class="grid grid-cols-2 gap-2 text-center">
        <div class="border rounded p-2">
          <div class="text-xs opacity-70">
            {{ t('components.laboratory.Expeditions.bestCombo') }}
          </div>
          <div class="text-lg font-bold tabular-nums">
            ×{{ lab.bestCombo }}
          </div>
        </div>
        <div class="border rounded p-2">
          <div class="text-xs opacity-70">
            {{ t('components.laboratory.Expeditions.wavesWon') }}
          </div>
          <div class="text-lg font-bold tabular-nums">
            {{ lab.wavesWon }}
          </div>
        </div>
      </section>

      <p class="text-xs opacity-80">
        {{ t('components.laboratory.Expeditions.weekly', { type: t(week.name) }) }}
      </p>

      <section class="flex flex-col gap-2">
        <h3 class="font-semibold">
          {{ t('components.laboratory.Expeditions.running', { count: expeditions.length, max: expeditions.length + freeSlots }) }}
        </h3>
        <p v-if="!expeditions.length" class="text-xs opacity-70">
          {{ t('components.laboratory.Expeditions.none') }}
        </p>
        <div v-for="e in expeditions" :key="e.id" class="flex items-center justify-between gap-2 border rounded p-2">
          <div class="min-w-0">
            <div class="truncate font-medium">
              {{ monOf(e.monId) ? t(monOf(e.monId)!.base.name) : '?' }}
            </div>
            <div class="text-xs opacity-70">
              {{ t(`components.laboratory.Expeditions.tiers.${e.tier}`) }}
            </div>
          </div>
          <UiButton v-if="store.isReady(e)" size="sm" type="valid" @click="onCollect(e.id)">
            {{ t('components.laboratory.Expeditions.collect') }}
          </UiButton>
          <span v-else class="tabular-nums">{{ formatCountdown(store.remainingMs(e) / 1000) }}</span>
        </div>
      </section>

      <section v-if="freeSlots > 0" class="flex flex-col gap-2">
        <h3 class="font-semibold">
          {{ t('components.laboratory.Expeditions.send') }}
        </h3>
        <div class="grid grid-cols-3 gap-2">
          <button
            v-for="id in expeditionTierIds"
            :key="id"
            type="button"
            class="border rounded p-2 text-left"
            :class="tierId === id ? 'border-primary bg-primary/10' : ''"
            @click="tierId = id"
          >
            <div class="font-medium">
              {{ t(`components.laboratory.Expeditions.tiers.${id}`) }}
            </div>
            <div class="text-xs opacity-70">
              {{ Math.round(expeditionTiers[id].durationMs / 60000) }} min · {{ t('components.laboratory.Expeditions.minLevel', { level: expeditionTiers[id].minLevel }) }}
            </div>
            <div class="text-xs">
              {{ expeditionShlagpur(expeditionTiers[id], false) }} ShlagPur + {{ t(`components.laboratory.Expeditions.box.${expeditionTiers[id].box}`) }}
            </div>
          </button>
        </div>
        <p class="text-xs opacity-70">
          {{ t('components.laboratory.Expeditions.boost', { minutes: WAVE_EXPEDITION_BOOST_MS / 60000 }) }}
        </p>
        <UiButton type="primary" @click="picking = true">
          {{ t('components.laboratory.Expeditions.choose') }}
        </UiButton>
      </section>
    </div>
  </UiModal>

  <ShlagemonSelectModal
    v-model="picking"
    :title="t('components.laboratory.Expeditions.choose')"
    :disabled-ids="busyIds"
    @select="onPick"
  />
</template>
