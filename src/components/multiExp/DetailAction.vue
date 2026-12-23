<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { multiExp as multiExpItem } from '~/data/items'
import { toast } from '~/modules/toast'
import { MULTI_EXP_MAX_LEVEL_GAP } from '~/utils/fatigue'
import { getMultiExpHint } from '~/utils/multiExpHint'

/**
 * Multi-EXP depuis la fiche d'un Shlagémon : ajout en un clic s'il reste de la
 * place, retrait en un clic s'il y est déjà. Quand la liste est pleine, le clic
 * ouvre un choix « qui remplacer ? » : on décide sans quitter la fiche, avec les
 * mêmes pastilles de lignée et d'évolution que la liste de gestion.
 * Masqué tant que le Multi-EXP n'est pas débloqué.
 */
const props = defineProps<{ mon: DexShlagemon }>()
const { t } = useI18n()
const store = useMultiExpStore()
const manage = useMultiExpModalStore()
const showSwap = ref(false)
const lineageStore = useLineageStore()

/** La ligne « Lignée » n'apparaît que s'il y a une pastille à montrer. */
const hasHints = computed(() => {
  const h = getMultiExpHint(props.mon, lineageStore.ownedIds, lineageStore.statusOf(props.mon.base.id))
  return h.missing > 0 || h.complete || !!h.evolution
})

const isMember = computed(() => store.isMember(props.mon.id))
const name = computed(() => t(props.mon.base.name))

function onAdd() {
  if (store.isFull)
    showSwap.value = true
  else
    store.add(props.mon.id)
}

function swapWith(outId: string) {
  const out = store.members.find(m => m.id === outId)
  if (store.replace(outId, props.mon.id)) {
    showSwap.value = false
    toast.success(t('components.multiExp.DetailAction.swapped', {
      out: out
        ? t(out.base.name)
        : '',
      name: name.value,
    }), { category: 'shlagemon', level: 0, pop: true })
  }
}

function openManage() {
  showSwap.value = false
  manage.open()
}
</script>

<template>
  <div v-if="store.unlocked" class="action">
    <div v-if="store.paused" class="row">
      <span class="flex-1 text-sm font-semibold opacity-75">{{ t('components.multiExp.Bar.off') }}</span>
      <UiButton size="sm" variant="outline" class="ml-auto" @click="store.setPaused(false)">
        {{ t('components.multiExp.Bar.resume') }}
      </UiButton>
    </div>
    <div v-if="isMember" class="row">
      <span class="flex items-center gap-2">
        <span :class="[multiExpItem.icon, multiExpItem.iconClass]" class="text-xl" aria-hidden="true" />
        <span class="font-semibold">{{ t('components.multiExp.DetailAction.member') }}</span>
      </span>
      <UiButton
        size="sm"
        variant="ghost"
        tone="danger"
        class="ml-auto flex items-center gap-1"
        :aria-label="t('components.multiExp.DetailAction.remove', { name })"
        @click="store.remove(mon.id)"
      >
        <span class="i-carbon:close" aria-hidden="true" />
        {{ t('components.multiExp.DetailAction.removeShort') }}
      </UiButton>
    </div>
    <div v-else-if="mon.busy" class="flex items-center gap-2 opacity-70">
      <span :class="[multiExpItem.icon]" class="text-xl" aria-hidden="true" />
      <span class="text-sm">{{ t('components.multiExp.DetailAction.busy') }}</span>
    </div>
    <div v-else-if="store.isTired(mon.id)" class="flex items-center gap-2 opacity-70">
      <span :class="[multiExpItem.icon]" class="text-xl" aria-hidden="true" />
      <span class="text-sm">{{ t('components.multiExp.DetailAction.exhausted') }}</span>
    </div>
    <button
      v-else
      type="button"
      class="add"
      :aria-label="store.isFull ? t('components.multiExp.DetailAction.swap', { name }) : t('components.multiExp.DetailAction.add', { name })"
      @click="onAdd"
    >
      <span class="relative inline-flex">
        <span :class="[multiExpItem.icon, multiExpItem.iconClass]" class="text-2xl" aria-hidden="true" />
        <span class="plus" aria-hidden="true"><span class="i-carbon:add" /></span>
      </span>
      <span class="flex flex-1 flex-col text-left leading-tight">
        <span class="font-semibold">{{ store.isFull ? t('components.multiExp.DetailAction.full') : t('components.multiExp.DetailAction.addShort') }}</span>
        <span class="text-xs opacity-75">{{ store.isFull ? t('components.multiExp.DetailAction.fullHint') : t('components.multiExp.DetailAction.slots', { n: store.slots - store.members.length }) }}</span>
        <span v-if="store.isTooLow(mon.id)" class="text-xs opacity-75">{{ t('components.multiExp.DetailAction.tooLow', { gap: MULTI_EXP_MAX_LEVEL_GAP }) }}</span>
      </span>
      <span v-if="store.isFull" class="i-carbon:arrows-horizontal" aria-hidden="true" />
    </button>
    <MultiExpLevelGap v-if="!isMember && !mon.busy && !store.isTired(mon.id)" :mon="mon" />
    <div v-if="isMember && hasHints" class="lineage">
      <span class="lineage-label">{{ t('components.multiExp.DetailAction.lineage') }}</span>
      <MultiExpHints :mon="mon" />
    </div>
  </div>

  <UiModal v-model="showSwap" size="sm" :title="t('components.multiExp.DetailAction.swapTitle')">
    <div class="flex flex-col gap-3">
      <p class="text-sm">
        {{ t('components.multiExp.DetailAction.swapText', { name }) }}
      </p>
      <MultiExpHints :mon="mon" />
      <ul class="flex flex-col gap-1">
        <li v-for="m in store.members" :key="m.id">
          <button type="button" class="swap-row" :aria-label="t('components.multiExp.DetailAction.swapOut', { out: t(m.base.name), name })" @click="swapWith(m.id)">
            <span class="h-9 w-9 flex shrink-0 items-center justify-center overflow-hidden">
              <ShlagemonImage :id="m.base.id" :alt="t(m.base.name)" :shiny="m.isShiny" :ultra="m.isUltra" class="max-h-9 max-w-9 object-contain" />
            </span>
            <span class="min-w-0 flex flex-1 flex-col leading-tight">
              <span class="flex items-baseline justify-between gap-2">
                <span class="truncate font-semibold">{{ t(m.base.name) }}</span>
                <span class="shrink-0 text-sm tabular-nums">{{ t('components.multiExp.Modal.level', { lvl: m.lvl }) }}</span>
              </span>
              <MultiExpHints :mon="m" class="mt-0.5" />
            </span>
            <span class="i-carbon:close shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
          </button>
        </li>
      </ul>
      <UiButton variant="tonal" @click="openManage">
        {{ t('components.multiExp.DetailAction.manage') }}
      </UiButton>
    </div>
  </UiModal>
</template>

<style scoped>
.action {
  /* Colonne à défilement : sans ça, la boîte se compresse et ses lignes débordent. */
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  min-height: 2.75rem;
  justify-content: center;
  border-radius: 0.75rem;
  padding: 0.375rem 0.75rem;
  font-size: 0.875rem;
  background: rgb(0 0 0 / 0.05);
}
.row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.lineage {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 0.5rem;
  border-top: 1px solid rgb(0 0 0 / 0.08);
  padding-top: 0.375rem;
}
.dark .lineage {
  border-top-color: rgb(255 255 255 / 0.1);
}
.lineage-label {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  opacity: 0.6;
}
.dark .action {
  background: rgb(255 255 255 / 0.07);
}
.add {
  display: flex;
  width: 100%;
  min-height: 2.75rem;
  align-items: center;
  gap: 0.75rem;
  border-radius: 0.5rem;
}
.add:hover {
  background: rgb(0 0 0 / 0.05);
}
.dark .add:hover {
  background: rgb(255 255 255 / 0.08);
}
.plus {
  position: absolute;
  right: -0.4rem;
  bottom: -0.3rem;
  display: inline-flex;
  width: 0.9rem;
  height: 0.9rem;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: rgb(5 150 105);
  color: #fff;
  font-size: 0.7rem;
}
.swap-row {
  display: flex;
  width: 100%;
  min-height: 3rem;
  align-items: center;
  gap: 0.5rem;
  border: 1px solid rgb(0 0 0 / 0.1);
  border-radius: 0.5rem;
  padding: 0.25rem 0.5rem;
  text-align: left;
}
.swap-row:hover {
  background: rgb(0 0 0 / 0.05);
}
.dark .swap-row {
  border-color: rgb(255 255 255 / 0.12);
}
.dark .swap-row:hover {
  background: rgb(255 255 255 / 0.08);
}
</style>
