<script setup lang="ts">
/** Ce que deviennent les villages après le boss final. Montré une fois, puis à la demande. */
const open = defineModel<boolean>({ required: true })
const { t } = useI18n()

const villages = [
  'village10',
  'village20',
  'village40',
  'village50',
  'village60',
  'village80',
  'village100',
] as const
</script>

<template>
  <UiModal v-model="open" guard-taps :title="t('components.anomaly.Epilogue.title')" size="md">
    <div class="flex flex-col gap-3 text-sm">
      <p class="font-semibold">
        {{ t('components.anomaly.Epilogue.intro') }}
      </p>
      <ul class="flex flex-col gap-2">
        <li v-for="village in villages" :key="village" class="rounded-xl bg-gray-100 p-3 dark:bg-white/5">
          <b class="block">{{ t(`data.zones.villages.${village}.name`) }}</b>
          {{ t(`components.anomaly.Epilogue.${village}`) }}
        </li>
      </ul>
    </div>
    <template #footer>
      <div class="w-full flex justify-center">
        <UiButton type="valid" @click="open = false">
          {{ t('components.anomaly.Epilogue.close') }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
