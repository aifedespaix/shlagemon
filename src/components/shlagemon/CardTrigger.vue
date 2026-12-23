<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

defineOptions({ inheritAttrs: false })
/** Le sprite d'une fiche, à toucher pour voir sa carte ; la pastille le signale. */
defineProps<{
  mon: DexShlagemon
  /** Simple cadre, sans carte (un adversaire). */
  disabled?: boolean
}>()
const { t } = useI18n()
const open = ref(false)
</script>

<template>
  <div v-if="disabled" v-bind="$attrs">
    <slot />
  </div>
  <button
    v-else
    v-bind="$attrs"
    type="button"
    class="relative cursor-pointer focus-visible:outline-3 focus-visible:outline-brand focus-visible:outline-solid"
    :aria-label="t('components.shlagemon.CardTrigger.open', { name: t(mon.base.name) })"
    aria-haspopup="dialog"
    data-test="open-card"
    @click="open = true"
  >
    <slot />
    <span class="absolute bottom-1 right-1 h-6 w-6 flex items-center justify-center rounded-md bg-gray-900/75 text-white" aria-hidden="true">
      <span class="i-mdi:cards-playing-outline text-base" />
    </span>
  </button>
  <ShlagemonCardModal v-if="open" v-model="open" :mon="mon" />
</template>
