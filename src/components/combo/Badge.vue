<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/** Pastille des mélanges qui agissent sur le porteur ; ouvre le carnet. */
const props = defineProps<{ mon: DexShlagemon | null }>()
const store = useCombosStore()
const { t } = useI18n()

/** Seuls les mélanges déjà trouvés s'affichent : la découverte passe par le combat. */
const active = computed(() => store.activeFor(props.mon).filter(c => store.discovered[c.id]))
</script>

<template>
  <button
    v-for="combo in active"
    :key="combo.id"
    v-tooltip="t(combo.name)"
    type="button"
    class="h-7 w-7 flex items-center justify-center border border-fuchsia-500 rounded-full bg-white text-fuchsia-600 dark:bg-gray-900 dark:text-fuchsia-300"
    :aria-label="t(combo.name)"
    @click.stop="store.openBook()"
  >
    <span class="h-4 w-4" :class="combo.icon" aria-hidden="true" />
  </button>
</template>
