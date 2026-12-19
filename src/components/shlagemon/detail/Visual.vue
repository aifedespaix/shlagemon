<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/** Colonne visuel : sprite, pastilles de types (ouvrent le tableau des faiblesses) et étiquettes d'état en slot. */
defineProps<{ mon: DexShlagemon }>()
const { t } = useI18n()
</script>

<template>
  <section class="flex flex-col gap-3">
    <div class="h-36 flex items-center justify-center rounded-xl bg-gray-100 p-3 sm:h-56 dark:bg-white/5">
      <ShlagemonImage
        :id="mon.base.id"
        :alt="t(mon.base.name)"
        :shiny="mon.isShiny"
        :ultra="mon.isUltra"
        class="h-full object-contain"
      />
    </div>
    <div class="flex flex-wrap items-center justify-center gap-2">
      <ShlagemonType
        v-for="type in mon.base.types"
        :key="type.id"
        :value="type"
        size="sm"
        open-on-click
      />
    </div>
    <ul class="flex flex-wrap justify-center gap-1.5 text-xs font-semibold empty:hidden">
      <slot />
    </ul>
  </section>
</template>
