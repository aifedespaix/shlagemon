<script setup lang="ts">
/**
 * Mobile: the notification journal as a bottom sheet (UiModal handles the
 * handle, the swipe down and the safe area). Opened by the bell of the bottom bar.
 */
const { t } = useI18n()
const store = useNotificationsStore()
const open = computed({
  get: () => store.sheetOpen,
  set: (value: boolean) => store.toggleSheet(value),
})
</script>

<template>
  <UiModal v-model="open" :title="t('components.notification.Panel.title')" size="md" content-padding="none" fill>
    <NotificationPanel />
  </UiModal>
</template>
