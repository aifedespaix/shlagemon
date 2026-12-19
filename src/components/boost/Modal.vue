<script setup lang="ts">
import { AUTO_POTION_STATS, potionTiersFor } from '~/stores/autoPotion'

/**
 * « Potions actives » : état des 5 boosts de 10 min, stock par palier et
 * renouvellement automatique. Tient sans défilement sur mobile.
 */
const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()

const { t } = useI18n()
const show = computed<boolean>({
  get: () => props.modelValue,
  set: (v: boolean) => emit('update:modelValue', v),
})

const auto = useAutoPotionStore()
const ambush = useAmbushStore()
const bulkTiers = potionTiersFor(AUTO_POTION_STATS[0]).map(x => x.percent)

const now = ref(Date.now())
const { pause, resume } = useIntervalFn(() => (now.value = Date.now()), 1000, { immediate: false })
watch(show, (open) => {
  if (open) {
    now.value = Date.now()
    resume()
    useAutoPotionStore().markSeen()
  }
  else {
    pause()
  }
}, { immediate: true })
onUnmounted(pause)
</script>

<template>
  <UiModal v-model="show" size="sm" content-padding="none">
    <template #title>
      <span class="i-carbon-flash text-xl text-brand-ink" aria-hidden="true" />
      {{ t('components.boost.Modal.title') }}
    </template>
    <div class="px-3 pb-3 pt-1">
      <div class="mb-1 px-1">
        <div
          class="grid grid-cols-3 gap-1"
          role="group"
          :aria-label="t('components.boost.Modal.allLabel')"
        >
          <button
            v-for="p in bulkTiers"
            :key="p"
            type="button"
            class="min-h-11 border rounded-lg px-1 text-xs font-bold leading-tight transition-colors"
            :class="auto.commonTier === p ? 'border-[rgb(var(--brand-solid))] bg-[rgb(var(--brand-solid))] text-white' : 'border-black/12 dark:border-white/15'"
            :aria-pressed="auto.commonTier === p"
            @click="auto.setAllTiers(p)"
          >
            {{ t('components.boost.Modal.all', { percent: p }) }}
          </button>
        </div>
        <div class="mt-1 flex items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
          <span>{{ auto.commonTier === null ? t('components.boost.Modal.intro') : t('components.boost.Modal.allOn', { percent: auto.commonTier }) }}</span>
          <button
            v-if="auto.activeCount > 0"
            type="button"
            class="min-h-11 px-2 underline"
            @click="auto.setAllTiers(null)"
          >
            {{ t('components.boost.Modal.allOff') }}
          </button>
        </div>
      </div>
      <BoostRow v-for="stat in AUTO_POTION_STATS" :key="stat" :stat="stat" :now="now" />
      <!-- Répulsif Fâchiste : caché tant que le joueur n'en a jamais eu (pas de spoil). -->
      <BoostRepelRow v-if="ambush.visible" :now="now" />
    </div>
  </UiModal>
</template>
