<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { getArena } from '~/data/arenas'
import { multiExp as multiExpItem } from '~/data/items'

/**
 * Manage the Multi-EXP list: who shares the XP, how much each gets, and the
 * objectives that open more slots.
 */
const store = useMultiExpStore()
const modal = useMultiExpModalStore()
const dex = useShlagedexStore()
const { t } = useI18n()

const detailModal = useDexDetailModalStore()
const showPicker = ref(false)

const memberIds = computed(() => store.members.map(m => m.id))
const freeSlots = computed(() => Math.max(0, store.slots - store.members.length))
const lockedSlots = computed(() => store.maxSlots - store.slots)
const share = computed(() => Math.round(store.sharePercent * 10) / 10)

/** Once the list is full, only current members can be picked (to remove them). */
const disabledIds = computed(() => store.isFull
  ? dex.shlagemons.filter(m => !store.isMember(m.id)).map(m => m.id)
  : [])

function objectiveLabel(objective: typeof store.objectives[number]) {
  const arena = objective.arenaId
    ? getArena(objective.arenaId)
    : undefined
  return t(`components.multiExp.Modal.objectives.${objective.kind}`, {
    n: objective.target,
    name: arena
      ? t(arena.badge.name)
      : '',
  })
}

function onPick(mon: DexShlagemon) {
  store.toggle(mon.id)
}
</script>

<template>
  <UiModal v-model="modal.isVisible">
    <template #title>
      <span :class="[multiExpItem.icon, multiExpItem.iconClass]" class="text-2xl" aria-hidden="true" />
      {{ t(multiExpItem.name) }}
    </template>
    <div class="flex flex-col gap-4">
      <p v-if="!store.unlocked" class="text-sm">
        {{ t('components.multiExp.Modal.locked') }}
      </p>

      <section v-else class="flex flex-col gap-2" :aria-label="t('components.multiExp.Modal.listTitle')">
        <MultiExpBadges />
        <p class="text-sm">
          {{ t('components.multiExp.Modal.summary', { count: store.members.length, slots: store.slots, pool: store.poolPercent }) }}
          <template v-if="store.receivers.length">
            {{ t('components.multiExp.Modal.share', { share }) }}
          </template>
        </p>
        <ul
          v-if="store.members.length"
          class="max-h-56 flex flex-col gap-1 overflow-y-auto overscroll-contain pr-1"
          :aria-label="t('components.multiExp.Modal.listTitle')"
        >
          <li
            v-for="mon in store.members"
            :key="mon.id"
            class="flex items-center gap-2 border border-gray-200 rounded-lg px-2 py-1 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800"
          >
            <button
              type="button"
              class="min-w-0 flex flex-1 items-center gap-2 rounded text-left"
              :aria-label="t('components.multiExp.Modal.openDetail', { name: t(mon.base.name) })"
              @click="detailModal.open(mon)"
            >
              <span class="h-9 w-9 flex shrink-0 items-center justify-center overflow-hidden">
                <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" class="max-h-9 max-w-9 object-contain" />
              </span>
              <span class="min-w-0 flex flex-1 flex-col leading-tight">
                <span class="truncate text-base font-semibold">{{ t(mon.base.name) }}</span>
                <span v-if="mon.id === dex.activeShlagemon?.id" class="truncate text-xs opacity-75">
                  {{ t('components.multiExp.Modal.active') }}
                </span>
              </span>
              <span class="shrink-0 whitespace-nowrap text-sm tabular-nums">{{ t('components.multiExp.Modal.level', { lvl: mon.lvl }) }}</span>
            </button>
            <UiButton
              size="xs"
              variant="ghost"
              tone="danger"
              icon
              :aria-label="t('components.multiExp.Modal.remove', { name: t(mon.base.name) })"
              @click="store.remove(mon.id)"
            >
              <span class="i-carbon:close" aria-hidden="true" />
            </UiButton>
          </li>
        </ul>
        <p v-if="freeSlots > 0" class="border border-gray-300 rounded-lg border-dashed px-2 py-1 text-center text-sm opacity-75 dark:border-gray-600">
          {{ t('components.multiExp.Modal.freeSlots', { n: freeSlots }) }}
        </p>
        <UiButton
          v-if="freeSlots > 0 || store.members.length"
          variant="tonal"
          @click="showPicker = true"
        >
          {{ t('components.multiExp.Modal.edit') }}
        </UiButton>
        <p v-if="lockedSlots > 0" class="text-xs opacity-75">
          {{ t('components.multiExp.Modal.lockedSlots', { n: lockedSlots }) }}
        </p>
      </section>

      <section class="flex flex-col gap-2" :aria-label="t('components.multiExp.Modal.objectivesTitle')">
        <h4 class="font-bold">
          {{ t('components.multiExp.Modal.objectivesTitle') }}
        </h4>
        <ul class="flex flex-col gap-2">
          <li v-for="objective in store.objectives" :key="objective.id" class="flex flex-col gap-1">
            <div class="flex items-center gap-2 text-sm">
              <span
                :class="objective.done ? 'i-carbon:checkmark-filled text-green-600 dark:text-green-400' : 'i-carbon:circle-dash opacity-60'"
                :aria-label="objective.done ? t('components.multiExp.Modal.done') : t('components.multiExp.Modal.todo')"
                role="img"
              />
              <span class="flex-1">{{ objectiveLabel(objective) }}</span>
              <span class="tabular-nums opacity-75">{{ objective.current }} / {{ objective.target }}</span>
            </div>
            <UiProgressBar v-if="!objective.done && objective.target > 1" :value="objective.current" :max="objective.target" thin />
          </li>
        </ul>
      </section>
    </div>
  </UiModal>
  <ShlagemonSelectModal
    v-model="showPicker"
    :title="t('components.multiExp.Modal.pickerTitle', { count: store.members.length, slots: store.slots })"
    :selected-ids="memberIds"
    :disabled-ids="disabledIds"
    :close-on-select="false"
    @select="onPick"
  />
</template>
