<script setup lang="ts">
import type { ZoneId } from '~/type/zone'

/**
 * Ligne « Shlagémon de prédilection » de la fiche de zone (carte) : par défaut le
 * principal reste utilisé ; un Shlagémon choisi ici devient le principal dans cette zone.
 */
const props = defineProps<{ zoneId: ZoneId }>()
const { t } = useI18n()
const favorites = useZoneFavoriteStore()
const open = ref(false)
const fav = computed(() => favorites.favoriteOf(props.zoneId))
</script>

<template>
  <div class="fav">
    <span class="min-w-0 flex flex-1 items-center gap-2">
      <span class="h-9 w-9 flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black/5 dark:bg-white/10">
        <ShlagemonImage v-if="fav" :id="fav.base.id" :alt="t(fav.base.name)" :shiny="fav.isShiny" :ultra="fav.isUltra" class="max-h-8 max-w-8 object-contain" />
        <span v-else class="i-carbon:star text-lg opacity-60" aria-hidden="true" />
      </span>
      <span class="min-w-0 flex flex-col leading-tight">
        <span class="text-[0.6875rem] font-bold tracking-wide uppercase opacity-60">{{ t('components.zone.FavoritePicker.title') }}</span>
        <span class="truncate text-sm font-semibold">
          {{ fav ? t(fav.base.name) : t('components.zone.FavoritePicker.none') }}
        </span>
      </span>
    </span>
    <UiButton v-if="fav" size="sm" variant="ghost" tone="neutral" :aria-label="t('components.zone.FavoritePicker.clear')" @click="favorites.set(zoneId, null)">
      <span class="i-carbon:close" aria-hidden="true" />
    </UiButton>
    <UiButton size="sm" variant="tonal" @click="open = true">
      {{ fav ? t('components.zone.FavoritePicker.change') : t('components.zone.FavoritePicker.pick') }}
    </UiButton>
    <ShlagemonSelectModal
      v-model="open"
      :title="t('components.zone.FavoritePicker.modalTitle')"
      :selected-ids="fav ? [fav.id] : []"
      @select="favorites.set(zoneId, $event)"
    />
  </div>
</template>

<style scoped>
.fav {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.375rem 0.5rem;
  border-radius: 0.625rem;
  background: rgb(128 128 150 / 0.12);
}
</style>
