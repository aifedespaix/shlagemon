<script setup lang="ts">
/**
 * Coup d'œil sur le Multi-EXP : Shlagémons actifs et places libres.
 * `corner` : deux micro-pastilles incrustées dans les coins d'un bouton
 * (actifs en haut à droite, places libres en bas à droite) ; le parent doit
 * être `relative`. Sans `corner` : deux pastilles plates en ligne.
 */
defineProps<{ corner?: boolean }>()
const store = useMultiExpStore()
const { t } = useI18n()

const active = computed(() => store.members.length)
const free = computed(() => Math.max(0, store.slots - store.members.length))
</script>

<template>
  <span
    :class="corner ? 'contents' : 'inline-flex items-center gap-1'"
    class="text-xs font-semibold tabular-nums"
  >
    <span
      v-tooltip="t('components.multiExp.Badges.active', { n: active })"
      class="inline-flex items-center rounded-full"
      :class="corner
        ? 'pointer-events-none absolute right-0.5 top-0.5 h-3 min-w-3 justify-center bg-[rgb(var(--brand-600))] px-0.5 text-[8px] leading-3 text-white'
        : 'gap-0.5 bg-[rgb(var(--brand-600)/0.15)] px-1.5 py-0.5 text-[rgb(var(--brand-700))] dark:bg-[rgb(var(--brand-400)/0.25)] dark:text-[rgb(var(--brand-200))]'"
      :aria-label="t('components.multiExp.Badges.active', { n: active })"
      role="img"
    >
      <span v-if="!corner" class="i-carbon:user-multiple" aria-hidden="true" />
      {{ active }}
    </span>
    <span
      v-tooltip="t('components.multiExp.Badges.free', { n: free })"
      class="inline-flex items-center rounded-full bg-gray-200 dark:bg-gray-700"
      :class="[free === 0 ? 'opacity-60' : '', corner
        ? 'pointer-events-none absolute bottom-0.5 right-0.5 h-3 min-w-3 justify-center px-0.5 text-[8px] leading-3 text-gray-800 dark:text-gray-100'
        : 'gap-0.5 px-1.5 py-0.5']"
      :aria-label="t('components.multiExp.Badges.free', { n: free })"
      role="img"
    >
      <span v-if="!corner" class="i-carbon:add" aria-hidden="true" />
      <template v-if="corner">
        +
      </template>{{ free }}
    </span>
  </span>
</template>
