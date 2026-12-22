<script setup lang="ts">
/** Liste pleine : qui le nouveau venu remplace-t-il ? */
const { t } = useI18n()
const dex = useShlagedexStore()
const store = useMultiExpStore()
const mode = useMultiExpModalStore()
const team = useMultiExpTeam()
const incoming = computed(() => dex.shlagemons.find(m => m.id === mode.swapId) ?? null)
</script>

<template>
  <div v-if="incoming" class="flex flex-col gap-2">
    <p class="text-sm">
      {{ t('components.multiExp.Swap.text', { name: t(incoming.base.name) }) }}
    </p>
    <ul class="flex flex-col gap-1">
      <li v-for="mon in store.members" :key="mon.id">
        <button
          type="button"
          class="min-h-12 w-full flex items-center gap-2 border border-gray-300 rounded-lg px-2 py-1 text-left dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800"
          :aria-label="t('components.multiExp.Swap.out', { out: t(mon.base.name), name: t(incoming.base.name) })"
          @click="team.swap(mon, incoming)"
        >
          <span class="h-9 w-9 flex shrink-0 items-center justify-center overflow-hidden">
            <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="max-h-9 max-w-9 object-contain" />
          </span>
          <span class="min-w-0 flex flex-1 flex-col leading-tight">
            <span class="flex items-baseline justify-between gap-2">
              <span class="truncate font-semibold">{{ t(mon.base.name) }}</span>
              <span class="shrink-0 text-sm tabular-nums">{{ t('components.multiExp.Modal.level', { lvl: mon.lvl }) }}</span>
            </span>
            <MultiExpHints :mon="mon" class="mt-0.5" />
          </span>
          <span class="i-carbon:arrows-horizontal shrink-0" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </div>
</template>
