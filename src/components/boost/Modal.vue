<script setup lang="ts">
import { AUTO_POTION_STATS } from '~/stores/autoPotion'

/**
 * « Potions actives » : état des 5 boosts de 10 min et renouvellement
 * automatique. Feuille en bas sur mobile, modale compacte sur PC.
 */
const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()

const { t } = useI18n()
const show = computed<boolean>({
  get: () => props.modelValue,
  set: (v: boolean) => emit('update:modelValue', v),
})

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
    <div class="px-4 py-2">
      <p class="mb-1 text-xs text-gray-500 dark:text-gray-400">
        {{ t('components.boost.Modal.intro') }}
      </p>
      <BoostRow v-for="stat in AUTO_POTION_STATS" :key="stat" :stat="stat" :now="now" />
      <p class="mt-2 pb-2 text-xs text-gray-500 dark:text-gray-400">
        {{ t('components.boost.Modal.empty') }}
      </p>
    </div>
    <template #footer>
      <UiButton variant="plain" tone="brand" size="lg" block native-type="button" @click="show = false">
        {{ t('components.boost.Modal.done') }}
      </UiButton>
    </template>
  </UiModal>
</template>
