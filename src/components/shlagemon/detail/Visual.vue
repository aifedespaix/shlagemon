<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/** Colonne visuel : sprite, pastilles de types (ouvrent le tableau des faiblesses) et étiquettes d'état en slot. */
withDefaults(defineProps<{
  mon: DexShlagemon
  /** Le sprite ouvre la carte du Shlagémon (pas pour un adversaire). */
  openable?: boolean
}>(), { openable: true })
const { t } = useI18n()
</script>

<template>
  <section class="flex flex-col gap-3">
    <ShlagemonCardTrigger
      :mon="mon"
      :disabled="!openable"
      class="h-36 w-full flex items-center justify-center rounded-xl bg-gray-100 p-3 sm:h-56 dark:bg-white/5"
    >
      <ShlagemonImage
        :id="mon.base.id"
        :alt="t(mon.base.name)"
        :shiny="mon.isShiny"
        :ultra="mon.isUltra"
        class="h-full object-contain"
      />
    </ShlagemonCardTrigger>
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
