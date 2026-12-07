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

const titleId = useId()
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
  <UiModal v-model="modal.isVisible" footer-close :aria-labelledby="titleId">
    <div class="flex flex-col gap-4">
      <header class="flex items-center gap-2">
        <span :class="[multiExpItem.icon, multiExpItem.iconClass]" class="text-2xl" aria-hidden="true" />
        <h3 :id="titleId" class="text-lg font-bold">
          {{ t(multiExpItem.name) }}
        </h3>
      </header>

      <p v-if="!store.unlocked" class="text-sm">
        {{ t('components.multiExp.Modal.locked') }}
      </p>

      <section v-else class="flex flex-col gap-2" :aria-label="t('components.multiExp.Modal.listTitle')">
        <p class="text-sm">
          {{ t('components.multiExp.Modal.summary', { count: store.members.length, slots: store.slots, pool: store.poolPercent }) }}
          <template v-if="store.receivers.length">
            {{ t('components.multiExp.Modal.share', { share }) }}
          </template>
        </p>
        <ul class="flex flex-col gap-1">
          <li
            v-for="mon in store.members"
            :key="mon.id"
            class="flex items-center gap-2 border border-gray-200 rounded-lg p-1 dark:border-gray-700"
          >
            <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" class="h-10 w-10 object-contain" />
            <span class="flex-1 truncate font-semibold">{{ t(mon.base.name) }}</span>
            <span class="text-sm tabular-nums">{{ t('components.multiExp.Modal.level', { lvl: mon.lvl }) }}</span>
            <span v-if="mon.id === dex.activeShlagemon?.id" class="text-xs opacity-75">
              {{ t('components.multiExp.Modal.active') }}
            </span>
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
          <li
            v-for="n in freeSlots"
            :key="`free-${n}`"
            class="flex items-center justify-center border border-gray-300 rounded-lg border-dashed p-2 text-sm opacity-75 dark:border-gray-600"
          >
            {{ t('components.multiExp.Modal.freeSlot') }}
          </li>
        </ul>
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
