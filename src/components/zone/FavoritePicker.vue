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
  <div class="fav-wrap">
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
    </div>
    <p class="fav-hint">
      {{ t('components.zone.FavoritePicker.hint') }}
    </p>
    <ShlagemonSelectModal
      v-model="open"
      :title="t('components.zone.FavoritePicker.modalTitle')"
      :selected-ids="fav ? [fav.id] : []"
      @select="favorites.set(zoneId, $event)"
    >
      <template #header>
        <p class="shrink-0 rounded-lg bg-black/5 px-3 py-2 text-sm dark:bg-white/10">
          {{ t('components.zone.FavoritePicker.modalHint') }}
        </p>
      </template>
    </ShlagemonSelectModal>
  </div>
</template>

<style scoped>
.fav-hint {
  margin: 0.25rem 0.25rem 0;
  font-size: 0.75rem;
  line-height: 1.25;
  opacity: 0.7;
}
.fav {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.375rem 0.5rem;
  border-radius: 0.625rem;
  background: rgb(128 128 150 / 0.12);
}
</style>
