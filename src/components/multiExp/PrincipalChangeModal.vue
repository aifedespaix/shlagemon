<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { multiExp as multiExpItem } from '~/data/items'
import { MULTI_EXP_MAX_LEVEL_GAP } from '~/utils/fatigue'

/**
 * Confirmation d'un changement de Shlagémon principal quand il modifie qui
 * reçoit l'XP du Multi-EXP : on liste ceux qui la perdent et ceux qui la
 * retrouvent, on confirme ou on annule.
 */
const store = usePrincipalChangeStore()
const { t } = useI18n()

const open = computed({
  get: () => !!store.pending,
  set: (v: boolean) => {
    if (!v && store.pending)
      store.cancel()
  },
})

const next = computed(() => store.pending)
const minLevel = computed(() => Math.max(1, (next.value?.lvl ?? 0) - MULTI_EXP_MAX_LEVEL_GAP))

const groups = computed(() => [
  { key: 'loses', icon: 'i-carbon:arrow-down', list: store.loses },
  { key: 'gains', icon: 'i-carbon:arrow-up', list: store.gains },
].filter(g => g.list.length))

function name(mon: DexShlagemon) {
  return t(mon.base.name)
}
</script>

<template>
  <UiModal v-model="open" size="sm" :title="t('components.multiExp.PrincipalChangeModal.title')">
    <div v-if="next" class="flex flex-col gap-3">
      <div class="flex items-center gap-3 rounded-lg bg-gray-100 p-2 dark:bg-white/5">
        <span class="h-12 w-12 flex shrink-0 items-center justify-center overflow-hidden">
          <ShlagemonImage :id="next.base.id" :alt="name(next)" :shiny="next.isShiny" :ultra="next.isUltra" class="max-h-12 max-w-12 object-contain" />
        </span>
        <div class="min-w-0 flex flex-col leading-tight">
          <span class="truncate font-semibold">{{ name(next) }}</span>
          <span class="text-xs opacity-75">
            {{ t('components.multiExp.PrincipalChangeModal.becomes', { lvl: next.lvl }) }}
          </span>
        </div>
      </div>

      <p class="rule flex items-start gap-2 text-xs">
        <span :class="[multiExpItem.icon, multiExpItem.iconClass]" class="mt-0.5 shrink-0 text-base" aria-hidden="true" />
        <span>{{ t('components.multiExp.PrincipalChangeModal.rule', { gap: MULTI_EXP_MAX_LEVEL_GAP }) }}
          {{ minLevel > 1 ? t('components.multiExp.PrincipalChangeModal.ruleMin', { min: minLevel }) : t('components.multiExp.PrincipalChangeModal.ruleAll') }}</span>
      </p>

      <section v-for="group in groups" :key="group.key" class="flex flex-col gap-1">
        <h3 class="flex items-center gap-1 text-sm font-bold" :class="`group-${group.key}`">
          <span :class="group.icon" aria-hidden="true" />
          {{ t(`components.multiExp.PrincipalChangeModal.${group.key}`, { n: group.list.length }, group.list.length) }}
        </h3>
        <ul class="flex flex-col gap-1">
          <li v-for="mon in group.list" :key="mon.id" class="flex items-center gap-2 border border-gray-200 rounded-lg px-2 py-1 dark:border-gray-700">
            <span class="h-8 w-8 flex shrink-0 items-center justify-center overflow-hidden">
              <ShlagemonImage :id="mon.base.id" :alt="name(mon)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="max-h-8 max-w-8 object-contain" />
            </span>
            <span class="min-w-0 flex-1 truncate font-semibold">{{ name(mon) }}</span>
            <span class="shrink-0 text-sm tabular-nums">{{ t('components.multiExp.Modal.level', { lvl: mon.lvl }) }}</span>
          </li>
        </ul>
      </section>
    </div>
    <template #footer>
      <div class="flex gap-2">
        <UiButton class="flex-1" variant="tonal" tone="neutral" @click="store.cancel()">
          {{ t('components.multiExp.PrincipalChangeModal.cancel') }}
        </UiButton>
        <UiButton class="flex-1" @click="store.confirm()">
          {{ t('components.multiExp.PrincipalChangeModal.confirm') }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>

<style scoped>
.rule {
  border-left: 3px solid rgb(14 165 233);
  padding-left: 0.5rem;
}
.group-loses {
  color: rgb(180 83 9);
}
.group-gains {
  color: rgb(4 120 87);
}
.dark .group-loses {
  color: rgb(252 211 77);
}
.dark .group-gains {
  color: rgb(110 231 183);
}
</style>
