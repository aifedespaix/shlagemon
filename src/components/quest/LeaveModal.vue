<script setup lang="ts">
/** « Y aller » en plein combat ou en pleine partie : on confirme l'abandon. */
const { t } = useI18n()
const questUi = useQuestDetailStore()
const k = 'components.quest.Panel'

function confirm() {
  const leave = questUi.leaving
  questUi.leaving = null
  leave?.()
}
</script>

<template>
  <UiModal :model-value="!!questUi.leaving" :title="t(`${k}.leaveTitle`)" size="sm" @update:model-value="questUi.leaving = null">
    <p class="text-sm">
      {{ t(`${k}.leaveText`) }}
    </p>
    <template #footer>
      <div class="flex justify-end gap-2">
        <UiButton variant="tonal" tone="neutral" size="sm" @click="questUi.leaving = null">
          {{ t(`${k}.leaveCancel`) }}
        </UiButton>
        <UiButton variant="plain" tone="danger" size="sm" @click="confirm">
          {{ t(`${k}.leaveConfirm`) }}
        </UiButton>
      </div>
    </template>
  </UiModal>
</template>
