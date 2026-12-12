<script setup lang="ts">
/**
 * « Ton avancement ici » : what the player has done in this village and its
 * wild zone. Folded to one line (ring, one icon per goal), a tap unfolds the
 * detail with a check column on the right.
 */
const { t } = useI18n()
const { objectives, doneCount, percent } = useVillageProgress()
const open = useLocalStorage('shlagemon-village-progress-open', false)
const detailId = useId()
</script>

<template>
  <section v-if="objectives.length" class="village-progress rounded-2xl px-3 py-2">
    <button
      type="button"
      class="vp-head w-full flex items-center gap-3 rounded-xl text-left"
      :aria-expanded="open"
      :aria-controls="detailId"
      :aria-label="open ? t('components.village.Progress.hideDetail') : t('components.village.Progress.showDetail')"
      @click="open = !open"
    >
      <span class="vp-ring relative h-12 w-12 flex-none" :style="{ '--p': percent }" aria-hidden="true">
        <span class="absolute inset-[5px] flex items-center justify-center rounded-full bg-white text-xs font-bold tabular-nums dark:bg-gray-900">{{ percent }}%</span>
      </span>
      <span class="min-w-0 flex-1">
        <span class="block text-sm font-bold">{{ t('components.village.Progress.title') }}</span>
        <span class="block text-xs opacity-70">{{ t('components.village.Progress.summary', { done: doneCount, total: objectives.length }, doneCount) }}</span>
      </span>
      <span class="flex flex-none items-center gap-1" aria-hidden="true">
        <span
          v-for="o in objectives"
          :key="o.id"
          :class="[o.icon, o.done ? 'text-emerald-500' : 'text-gray-400 dark:text-gray-500']"
          class="h-4 w-4"
        />
        <span class="i-carbon:chevron-down ml-1 h-4 w-4 transition-transform duration-200" :class="{ 'rotate-180': open }" />
      </span>
    </button>
    <ul v-show="open" :id="detailId" class="m-0 mt-2 flex flex-col list-none gap-1.5 p-0">
      <li v-for="o in objectives" :key="o.id" class="flex items-center gap-2.5 text-sm">
        <span :class="[o.icon, o.done ? 'text-emerald-500' : 'text-gray-400 dark:text-gray-500']" class="h-5 w-5 flex-none" aria-hidden="true" />
        <span class="min-w-0 flex-1">
          <span class="flex items-baseline justify-between gap-2">
            <span class="truncate">{{ o.label }}</span>
            <span class="flex-none text-xs font-semibold tabular-nums" :class="o.done ? 'text-emerald-600 dark:text-emerald-400' : 'opacity-70'">{{ o.value }}</span>
          </span>
          <span class="mt-1 block h-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden="true">
            <span class="vp-bar block h-full rounded-full" :class="{ 'is-done': o.done }" :style="{ width: `${o.ratio * 100}%` }" />
          </span>
        </span>
        <span
          class="h-5 w-5 flex-none"
          :class="o.done ? 'i-carbon:checkmark-filled text-emerald-500' : 'i-carbon:circle-dash text-gray-300 dark:text-gray-600'"
          role="img"
          :aria-label="o.done ? t('components.village.Progress.done') : t('components.village.Progress.todo')"
        />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.village-progress {
  background: rgb(var(--brand-500) / 0.06);
  border: 1px solid rgb(var(--brand-500) / 0.18);
}
.vp-head:focus-visible {
  outline: 2px solid rgb(var(--brand-500));
  outline-offset: 2px;
}
.vp-ring {
  border-radius: 9999px;
  background: conic-gradient(rgb(var(--brand-500)) calc(var(--p) * 1%), rgb(148 163 184 / 0.25) 0);
}
.vp-bar {
  background: rgb(var(--brand-500));
  transition: width 0.3s ease;
}
.vp-bar.is-done {
  background: rgb(16 185 129);
}
@media (prefers-reduced-motion: reduce) {
  .vp-bar {
    transition: none;
  }
}
</style>
